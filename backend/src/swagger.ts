import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: "3.0.0",
        info: {
            title: "Motonomaad API",
            version: "1.0.0",
            description: "API documentation",
        },
        servers: [{ url: "http://localhost:4000" }],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: "http",
                    scheme: "bearer",
                    bearerFormat: "JWT",
                },
            },
            schemas: {
                User: {
                    type: "object",
                    properties: {
                        id: { type: "string", example: "665f1c2e9b1e8a0012345678" },
                        name: { type: "string", example: "Mihir" },
                        email: { type: "string", example: "user@example.com" },
                    },
                },
                AuthResponse: {
                    type: "object",
                    properties: {
                        message: { type: "string", example: "Login success" },
                        data: {
                            type: "object",
                            properties: {
                                token: { type: "string", example: "eyJhbGciOiJIUzUxMiIs..." },
                                user: { $ref: "#/components/schemas/User" },
                            },
                        },
                    },
                },
            },
        },
    },
    apis: ["./src/server.ts", "./src/routes/*.ts"],
};

export const swaggerSpec = swaggerJsdoc(options);