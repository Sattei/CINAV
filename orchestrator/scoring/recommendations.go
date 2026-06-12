package scoring

import (
	"fmt"
	"math"
	"sort"
)

func GenerateRecommendations(ref, cur SceneProfile) []Recommendation {
	recommendations := make([]Recommendation, 0)

	azDiff := normalizeSignedAngle(ref.LightAzimuth - cur.LightAzimuth)
	if math.Abs(azDiff) > 5 {
		direction := "right"
		if azDiff > 0 {
			direction = "left"
		}

		recommendations = append(recommendations, Recommendation{
			Parameter: "light_direction",
			Action:    fmt.Sprintf("Move key light %.0f° %s", math.Abs(azDiff), direction),
			Delta:     round1(math.Abs(azDiff)),
			Unit:      "deg",
			Priority:  1,
		})
	}

	colorDiff := ref.ColorTempK - cur.ColorTempK
	if math.Abs(colorDiff) > 200 {
		direction := "cooler"
		if ref.ColorTempK > cur.ColorTempK {
			direction = "warmer"
		}

		recommendations = append(recommendations, Recommendation{
			Parameter: "color_temperature",
			Action:    fmt.Sprintf("Shift color temperature %.0fK %s", math.Abs(colorDiff), direction),
			Delta:     round1(math.Abs(colorDiff)),
			Unit:      "K",
			Priority:  1,
		})
	}

	intensityDiff := ref.Intensity - cur.Intensity
	if math.Abs(intensityDiff) > 0.05 {
		stops := intensityDiff * 3
		direction := "reduce"
		if ref.Intensity > cur.Intensity {
			direction = "increase"
		}

		recommendations = append(recommendations, Recommendation{
			Parameter: "intensity",
			Action:    fmt.Sprintf("%s exposure %.1f stops", direction, math.Abs(stops)),
			Delta:     round1(math.Abs(stops)),
			Unit:      "stops",
			Priority:  2,
		})
	}

	shadowDiff := ref.ShadowHardness - cur.ShadowHardness
	if math.Abs(shadowDiff) > 0.1 {
		direction := "harder"
		if ref.ShadowHardness < cur.ShadowHardness {
			direction = "softer"
		}

		recommendations = append(recommendations, Recommendation{
			Parameter: "shadow_hardness",
			Action:    fmt.Sprintf("Use %s light source (diffusion %s)", direction, direction),
			Delta:     round1(math.Abs(shadowDiff)),
			Unit:      "ratio",
			Priority:  2,
		})
	}

	cameraDiff := ref.CameraHeightAngle - cur.CameraHeightAngle
	if math.Abs(cameraDiff) > 3 {
		direction := "lower"
		if ref.CameraHeightAngle > cur.CameraHeightAngle {
			direction = "raise"
		}

		cm := math.Abs(cameraDiff) * 4
		recommendations = append(recommendations, Recommendation{
			Parameter: "camera_height",
			Action:    fmt.Sprintf("%s camera ~%.0fcm", direction, cm),
			Delta:     round1(cm),
			Unit:      "cm",
			Priority:  3,
		})
	}

	sort.Slice(recommendations, func(i, j int) bool {
		return recommendations[i].Priority < recommendations[j].Priority
	})

	return recommendations
}
