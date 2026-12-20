FROM eclipse-temurin:21-jdk AS build
WORKDIR /app

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw
COPY src/ src/
# Database-backed tests run separately against the isolated test database.
RUN ./mvnw -B -ntp -DskipTests package && cp target/backend-*.jar /app/chronix.jar

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/chronix.jar /app/chronix.jar

# The container must accept connections through its network interface.
# Keep host port publication on loopback; Chronix is not an authenticated service.
ENV SERVER_ADDRESS=0.0.0.0 \
    SPRING_PROFILES_ACTIVE=dev
EXPOSE 8082 8081 8080
USER 10001:10001
ENTRYPOINT ["java", "-jar", "/app/chronix.jar"]
