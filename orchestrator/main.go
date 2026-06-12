package main

import (
	"log"
	"os"

	"github.com/gin-gonic/gin"

	"github.com/yourusername/cinav/orchestrator/handlers"
	"github.com/yourusername/cinav/orchestrator/queue"
)

func main() {
	if err := os.MkdirAll("/data/uploads", 0o755); err != nil {
		log.Fatalf("create uploads directory: %v", err)
	}

	redisURL := os.Getenv("REDIS_URL")
	if redisURL == "" {
		redisURL = "redis://localhost:6379"
	}

	rdb := queue.InitRedis(redisURL)

	router := gin.Default()
	router.Use(corsMiddleware())

	router.POST("/analyze", handlers.AnalyzeHandler(rdb))
	router.GET("/jobs/:job_id", handlers.JobStatusHandler(rdb))
	router.GET("/ws/:job_id", handlers.JobWSHandler(rdb))

	router.POST("/relight", handlers.RelightHandler(rdb))
	router.GET("/relight/:job_id", handlers.RelightStatusHandler(rdb))

	router.POST("/text-to-shot", handlers.TextToShotHandler(rdb))
	router.GET("/text-to-shot/:job_id", handlers.TextToShotStatusHandler(rdb))

	router.POST("/match", handlers.MatchHandler())

	router.OPTIONS("/*path", func(c *gin.Context) {
		c.Status(204)
	})

	if err := router.Run(":8080"); err != nil {
		log.Fatalf("start server: %v", err)
	}
}

func corsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}
