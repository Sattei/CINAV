FROM golang:1.22-alpine AS builder

WORKDIR /app

COPY go.mod ./

RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -o /cinav-orchestrator .

FROM scratch

COPY --from=builder /cinav-orchestrator /cinav-orchestrator

EXPOSE 8080

ENTRYPOINT ["/cinav-orchestrator"]
