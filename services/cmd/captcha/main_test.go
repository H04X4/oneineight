package main

import (
	"encoding/base64"
	"strings"
	"testing"
)

func TestShapesRender(t *testing.T) {
	for _, k := range kinds {
		if shape(k, 60, 60, 60, "#000") == "" {
			t.Fatalf("shape %q renders nothing", k)
		}
	}
}

func TestTileIsSVGDataURI(t *testing.T) {
	uri := tile("star")
	b64, ok := strings.CutPrefix(uri, "data:image/svg+xml;base64,")
	if !ok {
		t.Fatalf("unexpected prefix: %.40s", uri)
	}
	svg, err := base64.StdEncoding.DecodeString(b64)
	if err != nil || !strings.HasPrefix(string(svg), "<svg") || !strings.HasSuffix(string(svg), "</svg>") {
		t.Fatalf("bad svg: %v", err)
	}
	if strings.Contains(string(svg), "star") {
		t.Fatal("tile leaks the shape name")
	}
}
