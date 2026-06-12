package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/yourusername/cinav/orchestrator/scoring"
)

type matchRequest struct {
	Reference scoring.SceneProfile `json:"reference"`
	Current   scoring.SceneProfile `json:"current"`
}

func MatchHandler() gin.HandlerFunc {
	return func(c *gin.Context) {
		var req matchRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		matchScore := scoring.ComputeMatch(req.Reference, req.Current)
		recommendations := scoring.GenerateRecommendations(req.Reference, req.Current)

		c.JSON(http.StatusOK, gin.H{
			"match_score":     matchScore,
			"recommendations": recommendations,
		})
	}
}
