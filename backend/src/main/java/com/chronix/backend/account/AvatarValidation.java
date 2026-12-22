package com.chronix.backend.account;

import com.chronix.backend.account.repository.AvatarRepository;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;

import static org.springframework.http.HttpStatus.*;

public final class AvatarValidation {
    public static final int MAX_BYTES = 10 * 1024 * 1024;
    public static final int MAX_DIMENSION = 1024;
    public static final int MAX_GIF_FRAMES = 200;

    private AvatarValidation() {}

    public static AvatarRepository.Image validate(MultipartFile file) {
        if (file.isEmpty()) throw invalid("Choose a non-empty image.");
        if (file.getSize() > MAX_BYTES) throw new ResponseStatusException(PAYLOAD_TOO_LARGE, "Avatar must be at most 10 MiB.");
        try {
            byte[] data = file.getBytes();
            if (data.length > MAX_BYTES) throw new ResponseStatusException(PAYLOAD_TOO_LARGE, "Avatar must be at most 10 MiB.");
            String type = inspect(data);
            String declared = file.getContentType();
            if (declared != null && !declared.isBlank() && !"application/octet-stream".equals(declared)
                    && !type.equalsIgnoreCase(declared)) {
                throw invalid("Image content does not match its declared type.");
            }
            return new AvatarRepository.Image(type, data);
        } catch (IOException e) {
            throw invalid("Could not read this image.");
        }
    }

    private static String inspect(byte[] data) {
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(data))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw invalid("Choose a valid PNG, JPEG, WebP or GIF image.");
            var reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                String type = switch (format) {
                    case "png", "jpeg", "webp", "gif" -> "image/" + format;
                    default -> throw invalid("Choose a valid PNG, JPEG, WebP or GIF image.");
                };
                reader.setInput(stream, false, false);
                reader.addIIOReadWarningListener((source, warning) -> { throw invalid("Could not decode image."); });
                if (format.equals("gif")) {
                    if (data.length < 14 || data[data.length - 1] != 0x3b) throw invalid("Invalid GIF structure.");
                    dimensions(u16(data, 6), u16(data, 8));
                }
                int frames = reader.getNumImages(true);
                if (frames <= 0) throw invalid("Image has no frames.");
                if (frames > MAX_GIF_FRAMES) throw invalid("Image must have at most 200 frames.");
                // Bound dimensions before allocating decoded images. Decode every frame to
                // catch corrupt payloads; store original bytes so GIF animation is preserved.
                for (int i = 0; i < frames; i++) {
                    dimensions(reader.getWidth(i), reader.getHeight(i));
                }
                for (int i = 0; i < frames; i++) {
                    var image = reader.read(i);
                    if (image == null) throw invalid("Could not decode image.");
                    image.flush();
                }
                return type;
            } finally {
                reader.dispose();
            }
        } catch (IOException | IndexOutOfBoundsException | IllegalArgumentException e) {
            throw invalid("Could not decode image.");
        }
    }

    private static int u16(byte[] data, int offset) {
        return (data[offset] & 255) | ((data[offset + 1] & 255) << 8);
    }

    private static void dimensions(int width, int height) {
        if (width < 1 || height < 1 || width > MAX_DIMENSION || height > MAX_DIMENSION) {
            throw invalid("Avatar dimensions must be at most 1024 x 1024 pixels.");
        }
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(BAD_REQUEST, message);
    }
}
