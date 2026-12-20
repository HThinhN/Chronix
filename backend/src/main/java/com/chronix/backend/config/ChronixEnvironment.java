package com.chronix.backend.config;

import org.springframework.core.env.Environment;

import java.util.Arrays;
import java.util.ArrayList;
import java.util.List;

/** Resolve the expected database independently of configurable JDBC settings. */
public enum ChronixEnvironment {
    DEV("dev", "chronix_dev", "chronix_dev_app", 5173, "chronix-dev.localhost"),
    PROD("prod", "chronix", "chronix_app", 4173, "chronix.localhost"),
    TEST("test", "chronix_test", "chronix_test_app", 5174, "localhost"),
    E2E("e2e", "chronix_test", "chronix_test_app", 5174, "localhost");

    public final String profile;
    public final String database;
    public final String user;
    public final int frontendPort;
    public final String frontendHost;

    ChronixEnvironment(String profile, String database, String user, int frontendPort, String frontendHost) {
        this.profile = profile;
        this.database = database;
        this.user = user;
        this.frontendPort = frontendPort;
        this.frontendHost = frontendHost;
    }

    public String[] frontendOrigins() {
        var origins = new ArrayList<>(List.of(frontendHost, "localhost", "127.0.0.1").stream()
                .distinct()
                .map(host -> "http://" + host + ":" + frontendPort)
                .toList());
        if (this == DEV) origins.add("http://chronix-dev");
        if (this == PROD) origins.add("http://chronix");
        return origins.toArray(String[]::new);
    }

    public static ChronixEnvironment resolve(Environment environment) {
        List<ChronixEnvironment> matches = Arrays.stream(values())
                .filter(value -> environment.matchesProfiles(value.profile)).toList();
        if (matches.size() != 1) {
            throw new IllegalStateException("Select exactly one Chronix profile: dev, prod, test or e2e.");
        }
        return matches.getFirst();
    }
}
