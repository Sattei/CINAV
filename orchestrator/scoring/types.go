package scoring

type SceneProfile struct {
	LightAzimuth      float64 `json:"light_azimuth"`
	LightElevation    float64 `json:"light_elevation"`
	ColorTempK        float64 `json:"color_temp_k"`
	Intensity         float64 `json:"intensity"`
	ShadowHardness    float64 `json:"shadow_hardness"`
	CameraHeightAngle float64 `json:"camera_height_angle"`
	FocalLengthEquiv  int     `json:"focal_length_equiv"`
	Mood              string  `json:"mood"`
	LightingStyle     string  `json:"lighting_style"`
	SceneType         string  `json:"scene_type"`
}

type MatchScore struct {
	Overall           float64 `json:"overall"`
	LightingDirection float64 `json:"lighting_direction"`
	ColorTemperature  float64 `json:"color_temperature"`
	Intensity         float64 `json:"intensity"`
	CameraPosition    float64 `json:"camera_position"`
	ShadowQuality     float64 `json:"shadow_quality"`
}

type Recommendation struct {
	Parameter string  `json:"parameter"`
	Action    string  `json:"action"`
	Delta     float64 `json:"delta"`
	Unit      string  `json:"unit"`
	Priority  int     `json:"priority"`
}
