package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"github.com/yourusername/cinav/orchestrator/queue"
)

type relightRequest struct {
	SourceJobID    string  `json:"source_job_id" binding:"required"`
	LightAzimuth   float64 `json:"light_azimuth"`
	LightElevation float64 `json:"light_elevation"`
	ColorTempK     float64 `json:"color_temp_k"`
	Intensity      float64 `json:"intensity"`
}

func RelightHandler(rdb *redis.Client) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req relightRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		ctx := context.Background()

		status, err := queue.GetJobStatus(rdb, ctx, req.SourceJobID)
		if err != nil {
			if errors.Is(err, redis.Nil) {
				c.JSON(http.StatusBadRequest, gin.H{"error": "source job not found"})
				return
			}
			respondError(c, fmt.Errorf("get source job status: %w", err))
			return
		}
		if status != "done" {
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("source job is not complete (status: %s)", status)})
			return
		}

		if req.LightAzimuth < 0 || req.LightAzimuth > 360 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "light_azimuth must be between 0 and 360"})
			return
		}
		if req.LightElevation < 0 || req.LightElevation > 90 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "light_elevation must be between 0 and 90"})
			return
		}
		if req.ColorTempK < 2000 || req.ColorTempK > 12000 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "color_temp_k must be between 2000 and 12000"})
			return
		}
		if req.Intensity < 0 || req.Intensity > 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "intensity must be between 0 and 1"})
			return
		}

		jobID := uuid.NewString()
		job := map[string]interface{}{
			"type":            "relight",
			"job_id":          jobID,
			"source_job_id":   req.SourceJobID,
			"light_azimuth":   req.LightAzimuth,
			"light_elevation": req.LightElevation,
			"color_temp_k":    req.ColorTempK,
			"intensity":       req.Intensity,
			"created_at":      time.Now().Unix(),
		}

		if err := queue.PushJob(rdb, ctx, job); err != nil {
			respondError(c, fmt.Errorf("queue relight job: %w", err))
			return
		}
		if err := queue.SetJobStatus(rdb, ctx, jobID, "queued"); err != nil {
			respondError(c, fmt.Errorf("set relight job status: %w", err))
			return
		}

		c.JSON(http.StatusAccepted, gin.H{
			"relight_job_id": jobID,
		})
	}
}

func RelightStatusHandler(rdb *redis.Client) gin.HandlerFunc {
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

		if status == "done" || status == "error" {
			result, err := queue.GetJobResult(rdb, ctx, jobID)
			if err == nil {
				var payload map[string]interface{}
				if json.Unmarshal(result, &payload) == nil {
					for k, v := range payload {
						response[k] = v
					}
				}
			}
		}

		c.JSON(http.StatusOK, response)
	}
}
