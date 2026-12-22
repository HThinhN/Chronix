package com.chronix.backend;

import com.chronix.backend.account.*;
import com.chronix.backend.account.repository.AvatarRepository;
import com.chronix.backend.account.repository.AccountRepository;
import com.chronix.backend.account.entity.Account;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.IIOImage;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AvatarApiTests {
    static byte[] gif(int frames, int width) throws Exception {
        var writer = ImageIO.getImageWritersByFormatName("gif").next();
        var output = new ByteArrayOutputStream();
        try (var stream = new MemoryCacheImageOutputStream(output)) {
            writer.setOutput(stream);
            writer.prepareWriteSequence(null);
            var image = new BufferedImage(width, 1, BufferedImage.TYPE_BYTE_INDEXED);
            for (int i = 0; i < frames; i++) {
                writer.writeToSequence(new IIOImage(image, null, null), null);
            }
            writer.endWriteSequence();
        } finally {
            writer.dispose();
        }
        return output.toByteArray();
    }

    static MockMultipartFile file(byte[] bytes, String contentType) {
        return new MockMultipartFile("file", "avatar.img", contentType, bytes);
    }

    @Test
    void validatesRealImagesWithoutFlatteningAndRejectsInvalidInput() throws Exception {
        byte[] gif = gif(2, 10);
        assertArrayEquals(gif, AvatarValidation.validate(file(gif, "image/gif")).data());
        for (String format : new String[]{"png", "jpeg"}) {
            var out = new ByteArrayOutputStream();
            assertTrue(ImageIO.write(new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB), format, out));
            assertEquals("image/" + format, AvatarValidation.validate(file(out.toByteArray(), "image/" + format)).contentType());
        }
        for (var invalid : new MockMultipartFile[]{
                file(new byte[0], "image/gif"),
                file("GIF89a fake".getBytes(), "image/gif"),
                file(java.util.Arrays.copyOf(gif, gif.length - 1), "image/gif"),
                file(gif, "image/png"),
                file(gif(1, 1025), "image/gif"),
                file(gif(201, 1), "image/gif")}) {
            assertEquals(400, assertThrows(ResponseStatusException.class,
                    () -> AvatarValidation.validate(invalid)).getStatusCode().value());
        }
        assertEquals(413, assertThrows(ResponseStatusException.class,
                () -> AvatarValidation.validate(file(new byte[AvatarValidation.MAX_BYTES + 1], "image/gif"))).getStatusCode().value());
        assertEquals("image/gif", AvatarValidation.validate(file(gif(200, 1024), "image/gif")).contentType());
    }

    @Test
    void acceptsGifExactlyAtTenMiBAndRejectsOneByteMore() throws Exception {
        assertEquals(10485760, AvatarValidation.MAX_BYTES);
        byte[] original = gif(2, 10);
        // Insert legal GIF comment extensions before the trailer to create an exact-size fixture.
        var out = new ByteArrayOutputStream(AvatarValidation.MAX_BYTES);
        out.write(original, 0, original.length - 1);
        int remaining = AvatarValidation.MAX_BYTES - original.length;
        while (remaining > 0) {
            int size = Math.min(remaining, 259);
            if (remaining - size > 0 && remaining - size < 5) size -= 5 - (remaining - size);
            out.write(0x21);
            out.write(0xfe);
            out.write(size - 4);
            out.write(new byte[size - 4]);
            out.write(0);
            remaining -= size;
        }
        out.write(0x3b);
        byte[] exact = out.toByteArray();
        assertEquals(10485760, exact.length);
        assertArrayEquals(exact, AvatarValidation.validate(file(exact, "image/gif")).data());
        assertEquals(413, assertThrows(ResponseStatusException.class, () -> AvatarValidation.validate(
                file(java.util.Arrays.copyOf(exact, exact.length + 1), "image/gif"))).getStatusCode().value());
    }

    @Test
    void uploadReadAndRemoveRespectProfileStatusAndPreserveBytes() throws Exception {
        var repo = mock(AccountRepository.class);
        var images = mock(AvatarRepository.class);
        var profile = new Account();
        profile.setStatus("ACTIVE");
        profile.setAvatar("default");
        when(repo.findOneById(1)).thenReturn(Optional.of(profile));
        when(repo.findById(1L)).thenReturn(Optional.of(profile));
        var mvc = MockMvcBuilders.standaloneSetup(new AvatarController(new Avatars(new Accounts(repo), images))).build();
        byte[] gif = gif(2, 10);
        var image = new AvatarRepository.Image("image/gif", gif);
        mvc.perform(get("/api/accounts/1/avatar")).andExpect(status().isNotFound());
        mvc.perform(multipart(org.springframework.http.HttpMethod.PUT, "/api/accounts/1/avatar").file(file(gif, "image/gif")))
                .andExpect(status().isNoContent());
        verify(images).save(eq(1L), argThat(saved -> java.util.Arrays.equals(gif, saved.data())));
        assertEquals("default", profile.getAvatar());
        when(images.find(1)).thenReturn(Optional.of(image));
        for (String status : new String[]{"ACTIVE", "DEAD", "DELETED"}) {
            profile.setStatus(status);
            mvc.perform(get("/api/accounts/1/avatar")).andExpect(status().isOk())
                    .andExpect(content().contentType(MediaType.IMAGE_GIF))
                    .andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                    .andExpect(content().bytes(gif));
            if (!status.equals("ACTIVE")) {
                mvc.perform(multipart(org.springframework.http.HttpMethod.PUT, "/api/accounts/1/avatar").file(file(gif, "image/gif")))
                        .andExpect(status().isForbidden());
                mvc.perform(delete("/api/accounts/1/avatar")).andExpect(status().isForbidden());
            }
        }
        profile.setStatus("ACTIVE");
        mvc.perform(multipart(org.springframework.http.HttpMethod.PUT, "/api/accounts/1/avatar").file(file(new byte[]{1}, "image/gif")))
                .andExpect(status().isBadRequest());
        mvc.perform(delete("/api/accounts/1/avatar")).andExpect(status().isNoContent());
        verify(images, times(1)).save(anyLong(), any());
        verify(images, times(1)).remove(1);
        mvc.perform(get("/api/accounts/999/avatar")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/accounts/999/avatar")).andExpect(status().isNotFound());
    }

    @Test
    void decodesWebpThroughImageIoProvider() {
        // 1x1 lossless WebP.
        byte[] bytes = java.util.Base64.getDecoder().decode("UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==");
        assertEquals("image/webp", AvatarValidation.validate(file(bytes, "image/webp")).contentType());
    }
}
