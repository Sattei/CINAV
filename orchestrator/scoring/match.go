package scoring

import "math"

func ComputeMatch(ref, cur SceneProfile) MatchScore {
	lightingDirection := round1(maxScore(100 - (normalizedAzimuthDistance(ref.LightAzimuth, cur.LightAzimuth)/180)*100))

	colorDiff := math.Abs(math.Log(ref.ColorTempK) - math.Log(cur.ColorTempK))
	colorTemperature := round1(maxScore(100 - colorDiff*200))

	intensityDiff := math.Abs(ref.Intensity - cur.Intensity)
	intensity := round1(maxScore(100 - intensityDiff*100))

	cameraDiff := math.Abs(ref.CameraHeightAngle - cur.CameraHeightAngle)
	cameraPosition := round1(maxScore(100 - (cameraDiff/45)*100))

	shadowDiff := math.Abs(ref.ShadowHardness - cur.ShadowHardness)
	shadowQuality := round1(maxScore(100 - shadowDiff*100))

	overall := round1(
		lightingDirection*0.35 +
			colorTemperature*0.25 +
			intensity*0.20 +
			cameraPosition*0.10 +
			shadowQuality*0.10,
	)

	return MatchScore{
		Overall:           overall,
		LightingDirection: lightingDirection,
		ColorTemperature:  colorTemperature,
		Intensity:         intensity,
		CameraPosition:    cameraPosition,
		ShadowQuality:     shadowQuality,
	}
}

func round1(value float64) float64 {
	return math.Round(value*10) / 10
}

func maxScore(value float64) float64 {
	return math.Max(0, value)
}

func normalizedAzimuthDistance(a, b float64) float64 {
	diff := math.Abs(normalizeSignedAngle(a - b))
	if diff > 180 {
		return 360 - diff
	}

	return diff
}

func normalizeSignedAngle(value float64) float64 {
	for value > 180 {
		value -= 360
	}

	for value < -180 {
		value += 360
	}

	return value
}
