package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"github.com/redis/go-redis/v9"

	"github.com/yourusername/cinav/orchestrator/queue"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

func JobWSHandler(rdb *redis.Client) gin.HandlerFunc {
	return func(c *gin.Context) {
		jobID := c.Param("job_id")

		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil {
			return
		}
		defer conn.Close()

		ticker := time.NewTicker(500 * time.Millisecond)
		defer ticker.Stop()

		for range ticker.C {
			ctx := context.Background()

			status, err := queue.GetJobStatus(rdb, ctx, jobID)
			if err != nil {
				if errors.Is(err, redis.Nil) {
					_ = conn.WriteJSON(gin.H{"job_id": jobID, "status": "error", "error": "job not found"})
				}
				return
			}

			msg := gin.H{"job_id": jobID, "status": status}

			if status == "error" {
				result, rerr := queue.GetJobResult(rdb, ctx, jobID)
				if rerr == nil {
					var payload map[string]interface{}
					if json.Unmarshal(result, &payload) == nil {
						if errMsg, ok := payload["error"].(string); ok {
							msg["error"] = errMsg
						}
					}
				}
				_ = conn.WriteJSON(msg)
				return
			}

			if status == "done" {
				_ = conn.WriteJSON(msg)
				return
			}

			if err := conn.WriteJSON(msg); err != nil {
				return
			}
		}
	}
}
