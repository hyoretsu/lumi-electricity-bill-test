import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";

async function bootstrap() {
	// @ts-expect-error: This is a hacky workaround to fix issues with BigInt serialization.
	BigInt.prototype.toJSON = function () {
		const str = this.toString();
		return Number.parseInt(str, 10) ?? str;
	};

	const app = await NestFactory.create(AppModule, {
		cors: {
			origin: (origin, callback) => {
				const allowedOrigins: RegExp[] = [];

				if (process.env.NODE_ENV === "development") {
					allowedOrigins.push(/localhost/);
				}

				if (process.env.FRONTEND_URL) {
					allowedOrigins.push(new RegExp(process.env.FRONTEND_URL));
				}

				if (!origin || origin === "null") {
					callback(null, true);
					return;
				}

				const isAllowed = allowedOrigins.some(regex => regex.test(origin));

				if (isAllowed) {
					callback(null, true);
				} else {
					callback(new Error(`CORS blocked for origin: ${origin}`));
				}
			},
		},
	});

	await Promise.all([app.use(cookieParser()), app.use(helmet())]);

	app.useGlobalPipes(
		new ValidationPipe({
			forbidNonWhitelisted: true,
			transform: true,
			whitelist: true,
		}),
	);

	// Documentation
	const config = new DocumentBuilder()
		.setTitle("Lumi Electricity Bill Test Documentation")
		.setVersion("1.0.0")
		.build();
	const document = SwaggerModule.createDocument(app, config);
	SwaggerModule.setup("docs", app, document, {
		jsonDocumentUrl: "docs/json",
	});

	// Logger setup
	const logger = new Logger();
	app.useLogger(logger);

	const port = Number(process.env.PORT || 3000);

	try {
		await app.listen(port, "0.0.0.0");
		logger.log(`The server is running on port ${port}!`);
	} catch (err) {
		logger.error(`The server could not be started. Error: ${err}`);
	}
}

bootstrap();
