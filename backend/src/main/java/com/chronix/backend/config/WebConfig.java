package com.chronix.backend.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final ChronixEnvironment environment;

    public WebConfig(ChronixEnvironment environment) {
        this.environment = environment;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:" + environment.frontendPort,
                        "http://127.0.0.1:" + environment.frontendPort)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE")
                .exposedHeaders("X-Chronix-Environment");
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
                    throws Exception {
                String requested = request.getHeader("X-Chronix-Environment");
                response.setHeader("X-Chronix-Environment", environment.profile);
                if (requested != null && !environment.profile.equals(requested)) {
                    response.setStatus(409);
                    response.setContentType("application/problem+json");
                    response.getWriter().write("{\"detail\":\"Chronix environment mismatch. No changes were made.\"}");
                    return false;
                }
                return true;
            }
        }).addPathPatterns("/api/**");
    }
}
