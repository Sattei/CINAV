package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"github.com/yourusername/cinav/orchestrator/queue"
	"github.com/yourusername/cinav/orchestrator/scoring"
)

type analysisResult struct {
	Reference     scoring.SceneProfile `json:"reference"`
	Current       scoring.SceneProfile `json:"current"`
	HeatmapBase64 string               `json:"heatmap_base64"`
}

func JobStatusHandler(rdb *redis.Client) gin.HandlerFunc {
	return func(c *gin.Context) {
		jobID := c.Param("job_id")
		ctx := context.Background()

		status, err := queue.GetJobStatus(rdb, ctx, jobID)
		if err != nil {
			if errors.Is(err, redis.Nil) {
				c.JSON(http.StatusNotFound, gin.H{
					"error": fmt.Sprintf("job %s not found", jobID),
				})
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
			result, err := queue.GetJobResult(rdb, ctx, jobID)
			if err != nil {
				if !errors.Is(err, redis.Nil) {
					respondError(c, fmt.Errorf("get job result: %w", err))
					return
				}
			} else {
				var payload analysisResult
				if err := json.Unmarshal(result, &payload); err != nil {
					respondError(c, fmt.Errorf("parse job result: %w", err))
					return
				}

				response["profiles"] = gin.H{
					"reference": payload.Reference,
					"current":   payload.Current,
				}
				response["match_score"] = scoring.ComputeMatch(payload.Reference, payload.Current)
				response["recommendations"] = scoring.GenerateRecommendations(payload.Reference, payload.Current)
				response["heatmap_base64"] = payload.HeatmapBase64
			}
		}

		c.JSON(http.StatusOK, response)
	}
}
