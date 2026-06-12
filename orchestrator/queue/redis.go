package queue

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

const (
	jobsListKey       = "cinav:jobs"
	jobStatusKeyFmt   = "cinav:job:%s:status"
	jobResultKeyFmt   = "cinav:job:%s:result"
	redisTimeout      = 5 * time.Second
	jobResultLifetime = time.Hour
)

func InitRedis(url string) *redis.Client {
	options, err := redis.ParseURL(url)
	if err != nil {
		panic(err)
	}

	return redis.NewClient(options)
}

func PushJob(rdb *redis.Client, ctx context.Context, job map[string]interface{}) error {
	timeoutCtx, cancel := context.WithTimeout(ctx, redisTimeout)
	defer cancel()

	payload, err := json.Marshal(job)
	if err != nil {
		return err
	}

	return rdb.LPush(timeoutCtx, jobsListKey, payload).Err()
}

func SetJobStatus(rdb *redis.Client, ctx context.Context, jobID, status string) error {
	timeoutCtx, cancel := context.WithTimeout(ctx, redisTimeout)
	defer cancel()

	return rdb.Set(timeoutCtx, jobStatusKey(jobID), status, 0).Err()
}

func GetJobStatus(rdb *redis.Client, ctx context.Context, jobID string) (string, error) {
	timeoutCtx, cancel := context.WithTimeout(ctx, redisTimeout)
	defer cancel()

	return rdb.Get(timeoutCtx, jobStatusKey(jobID)).Result()
}

func SetJobResult(rdb *redis.Client, ctx context.Context, jobID string, result []byte) error {
	timeoutCtx, cancel := context.WithTimeout(ctx, redisTimeout)
	defer cancel()

	return rdb.Set(timeoutCtx, jobResultKey(jobID), result, jobResultLifetime).Err()
}

func GetJobResult(rdb *redis.Client, ctx context.Context, jobID string) ([]byte, error) {
	timeoutCtx, cancel := context.WithTimeout(ctx, redisTimeout)
	defer cancel()

	value, err := rdb.Get(timeoutCtx, jobResultKey(jobID)).Bytes()
	if err != nil {
		return nil, err
	}

	return value, nil
}

func jobStatusKey(jobID string) string {
	return fmt.Sprintf(jobStatusKeyFmt, jobID)
}

func jobResultKey(jobID string) string {
	return fmt.Sprintf(jobResultKeyFmt, jobID)
}
