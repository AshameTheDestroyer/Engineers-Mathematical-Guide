# Back-end Server

## Project setup

```bash
npm install
cp .env.example .env
```

Set `JWT_SECRET` in `.env` and make sure MongoDB and MinIO are running. See the root README for the MinIO setup steps.

## Seed sample data

```bash
npm run seed
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```
