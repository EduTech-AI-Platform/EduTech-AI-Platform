FROM amazoncorretto:21-al2023 AS build
WORKDIR /workspace
RUN dnf install -y tar gzip && dnf clean all
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
COPY src src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -ntp -DskipTests package

FROM amazoncorretto:21-al2023-headless
WORKDIR /app
COPY --from=build /workspace/target/*.jar app.jar
USER 10001:10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
