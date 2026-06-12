package handlers

import (
	"context"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"github.com/yourusername/cinav/orchestrator/queue"
)

const uploadsRoot = "/data/uploads"

var allowedImageMIMETypes = map[string]struct{}{
	"image/jpeg": {},
	"image/png":  {},
	"image/webp": {},
}

func AnalyzeHandler(rdb *redis.Client) gin.HandlerFunc {
	return func(c *gin.Context) {
		referenceHeader, err := c.FormFile("reference")
		if err != nil {
			respondError(c, fmt.Errorf("reference file is required: %w", err))
			return
		}

		currentHeader, err := c.FormFile("current")
		if err != nil {
			respondError(c, fmt.Errorf("current file is required: %w", err))
			return
		}

		if err := validateImageFile(referenceHeader); err != nil {
			respondError(c, fmt.Errorf("invalid reference file: %w", err))
			return
		}

		if err := validateImageFile(currentHeader); err != nil {
			respondError(c, fmt.Errorf("invalid current file: %w", err))
			return
		}

		jobID := uuid.NewString()
		jobDir := filepath.Join(uploadsRoot, jobID)
		if err := os.MkdirAll(jobDir, 0o755); err != nil {
			respondError(c, fmt.Errorf("create job directory: %w", err))
			return
		}

		referencePath := filepath.Join(jobDir, "reference.jpg")
		if err := saveUploadedFile(referenceHeader, referencePath); err != nil {
			respondError(c, fmt.Errorf("save reference file: %w", err))
			return
		}

		currentPath := filepath.Join(jobDir, "current.jpg")
		if err := saveUploadedFile(currentHeader, currentPath); err != nil {
			respondError(c, fmt.Errorf("save current file: %w", err))
			return
		}

		job := map[string]interface{}{
			"job_id":     jobID,
			"type":       "analysis",
			"ref_path":   referencePath,
			"cur_path":   currentPath,
			"created_at": time.Now().Unix(),
		}

		ctx := context.Background()
		if err := queue.PushJob(rdb, ctx, job); err != nil {
			respondError(c, fmt.Errorf("queue job: %w", err))
			return
		}

		if err := queue.SetJobStatus(rdb, ctx, jobID, "queued"); err != nil {
			respondError(c, fmt.Errorf("set job status: %w", err))
			return
		}

		c.JSON(http.StatusAccepted, gin.H{
			"job_id": jobID,
			"status": "queued",
		})
	}
}

func validateImageFile(header *multipart.FileHeader) error {
	file, err := header.Open()
	if err != nil {
		return err
	}
	defer file.Close()

	buffer := make([]byte, 512)
	n, err := file.Read(buffer)
	if err != nil && err != io.EOF {
		return err
	}

	mimeType := http.DetectContentType(buffer[:n])
	if _, ok := allowedImageMIMETypes[mimeType]; !ok {
		return fmt.Errorf("unsupported MIME type %q", mimeType)
	}

	return nil
}

func saveUploadedFile(header *multipart.FileHeader, destination string) error {
	source, err := header.Open()
	if err != nil {
		return err
	}
	defer source.Close()

	target, err := os.Create(destination)
	if err != nil {
		return err
	}
	defer target.Close()

	_, err = io.Copy(target, source)
	return err
}

func respondError(c *gin.Context, err error) {
	c.JSON(http.StatusInternalServerError, gin.H{
		"error": err.Error(),
	})
}
