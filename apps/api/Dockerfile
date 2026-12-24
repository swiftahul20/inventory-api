FROM --platform=$BUILDPLATFORM golang:1.27-alpine AS goose-build

ARG TARGETOS
ARG TARGETARCH

RUN CGO_ENABLED=0 GOOS=${TARGETOS} GOARCH=${TARGETARCH} go install -tags='no_clickhouse no_sqlite3 no_mysql no_mssql no_ydb no_vertica no_libsql' github.com/pressly/goose/v3/cmd/goose@v3.30.2 \
    && mkdir -p /out \
    && goose_binary="$(find "$(go env GOPATH)/bin" -type f -name goose -print -quit)" \
    && test -n "$goose_binary" \
    && cp "$goose_binary" /out/goose

FROM --platform=$BUILDPLATFORM golang:1.27-alpine AS build

ARG TARGETOS
ARG TARGETARCH

WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=${TARGETOS} GOARCH=${TARGETARCH} go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api \
    && CGO_ENABLED=0 GOOS=${TARGETOS} GOARCH=${TARGETARCH} go build -trimpath -ldflags="-s -w" -o /out/seed-admin ./cmd/seed-admin

FROM alpine:3.23

RUN apk add --no-cache ca-certificates

WORKDIR /app
COPY --from=build /out/api /usr/local/bin/api
COPY --from=build /out/seed-admin /usr/local/bin/seed-admin
COPY --from=goose-build /out/goose /usr/local/bin/goose
COPY --from=build /src/db/migrations /app/db/migrations

USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/api"]
