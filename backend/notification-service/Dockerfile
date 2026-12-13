
FROM maven:3.9-eclipse-temurin-17 AS build

WORKDIR /app

COPY pom.xml .
COPY src ./src

RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

# Install CA certificates
RUN apk add --no-cache ca-certificates

# Copy Aiven Kafka CA certificate
COPY certs/ca.pem /tmp/ca.pem

# Import CA certificate into Java truststore
RUN keytool -importcert -noprompt \
    -alias aiven-kafka-ca \
    -file /tmp/ca.pem \
    -keystore "$JAVA_HOME/lib/security/cacerts" \
    -storepass changeit

COPY --from=build /app/target/*.jar app.jar

ENTRYPOINT ["java", "-jar", "app.jar"]
