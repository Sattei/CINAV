package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"github.com/yourusername/cinav/orchestrator/queue"
)

type textToShotRequest struct {
	Description string `json:"description" binding:"required"`
}

func TextToShotHandler(rdb *redis.Client) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req textToShotRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		description := strings.TrimSpace(req.Description)
		if description == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "description is required"})
			return
		}
		if len([]rune(description)) > 500 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "description must be 500 characters or fewer"})
			return
		}

		jobID := uuid.NewString()
		job := map[string]interface{}{
			"type":        "text_to_shot",
			"job_id":      jobID,
			"description": description,
			"created_at":  time.Now().Unix(),
		}

		ctx := context.Background()
		if err := queue.PushJob(rdb, ctx, job); err != nil {
			respondError(c, fmt.Errorf("queue text_to_shot job: %w", err))
			return
		}
		if err := queue.SetJobStatus(rdb, ctx, jobID, "queued"); err != nil {
			respondError(c, fmt.Errorf("set job status: %w", err))
			return
		}

		c.JSON(http.StatusAccepted, gin.H{
			"job_id": jobID,
		})
	}
}

func TextToShotStatusHandler(rdb *redis.Client) gin.HandlerFunc {
	return func(c *gin.Context) {
		jobID := c.Param("job_id")
		ctx := context.Background()

		status, err := queue.GetJobStatus(rdb, ctx, jobID)
		if err != nil {
			if errors.Is(err, redis.Nil) {
				c.JSON(http.StatusNotFound, gin.H{"error": fmt.Sprintf("job %s not found", jobID)})
				return
			}
			respondError(c, fmt.Errorf("get job status: %w", err))
			return
		}

		response := gin.H{
			"job_id": jobID,
			"status": status,
		}

		if status == "done" {
			result, rerr := queue.GetJobResult(rdb, ctx, jobID)
			if rerr == nil {
				var payload map[string]interface{}
				if json.Unmarshal(result, &payload) == nil {
					response["profile"] = payload
				}
			}
		} else if status == "error" {
			result, rerr := queue.GetJobResult(rdb, ctx, jobID)
			if rerr == nil {
				var payload map[string]interface{}
				if json.Unmarshal(result, &payload) == nil {
					if errMsg, ok := payload["error"].(string); ok {
						response["error"] = errMsg
					}
				}
			}
		}

		c.JSON(http.StatusOK, response)
	}
}
