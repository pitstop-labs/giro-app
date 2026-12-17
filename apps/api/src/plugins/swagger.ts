import swagger from "@fastify/swagger";
import swaggerUI from "@fastify/swagger-ui";
import type { FastifyInstance } from "fastify";
import { getEnv } from "../config/env";
import { getPackageVersion } from "../shared/utils/version";

export async function initSwagger(app: FastifyInstance) {
  const env = getEnv();
  const version = await getPackageVersion();

  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Giro API",
        description: "Secure authentication API with JWT access tokens and refresh token rotation.",
        version,
      },
      servers: [
        {
          url: `http://localhost:${env.PORT}`,
          description: env.NODE_ENV === "production" ? "Production" : "Local",
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
        },
      },
    },
  });

  await app.register(swaggerUI, {
    routePrefix: "/docs",
    uiConfig: {
      docExpansion: "list",
      deepLinking: false,
    },
    staticCSP: true,
  });
}
