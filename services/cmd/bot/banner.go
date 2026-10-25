package main

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"math"
	"math/rand/v2"
)

// banner рисует обложку приветствия: тёмное поле из тысяч точек-людей
// и одну светящуюся розовую точку — «вас».
func banner() []byte {
	const w, h = 1280, 640
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	r := rand.New(rand.NewPCG(8, 1))

	// Фон: мягкий вертикальный градиент
	for y := 0; y < h; y++ {
		t := float64(y) / h
		c := color.RGBA{uint8(10 + 8*t), uint8(10 + 6*t), uint8(16 + 14*t), 255}
		for x := 0; x < w; x++ {
			img.SetRGBA(x, y, c)
		}
	}

	blend := func(x, y int, c color.RGBA, a float64) {
		if x < 0 || y < 0 || x >= w || y >= h || a <= 0 {
			return
		}
		o := img.RGBAAt(x, y)
		mix := func(b, f uint8) uint8 { return uint8(float64(b)*(1-a) + float64(f)*a) }
		img.SetRGBA(x, y, color.RGBA{mix(o.R, c.R), mix(o.G, c.G), mix(o.B, c.B), 255})
	}
	dot := func(cx, cy, rad float64, c color.RGBA, alpha float64) {
		for y := int(cy - rad - 2); y <= int(cy+rad+2); y++ {
			for x := int(cx - rad - 2); x <= int(cx+rad+2); x++ {
				d := math.Hypot(float64(x)+0.5-cx, float64(y)+0.5-cy)
				blend(x, y, c, alpha*math.Max(0, math.Min(1, rad-d+0.5)))
			}
		}
	}

	// «Карта мира» из точек — неравномерная плотность, как на сайте
	const step = 16.0
	gray := color.RGBA{235, 235, 245, 255}
	for y := step / 2; y < h; y += step {
		for x := step / 2; x < w; x += step {
			n := math.Sin(x*0.0085)*math.Cos(y*0.013) + math.Sin((x+y)*0.005)*0.8 + math.Cos(x*0.02-y*0.004)*0.3
			if n < -0.2 {
				continue
			}
			a := 0.10 + 0.22*r.Float64()
			dot(x+(r.Float64()-0.5)*4, y+(r.Float64()-0.5)*4, 1.6+r.Float64()*0.9, gray, a)
		}
	}

	// Розовое свечение и точка
	px, py := 812.0, 300.0
	pink := color.RGBA{255, 55, 95, 255}
	for rad := 90.0; rad > 6; rad -= 2 {
		dot(px, py, rad, pink, 0.018)
	}
	dot(px, py, 9, pink, 1)
	dot(px, py, 4, color.RGBA{255, 210, 222, 255}, 0.9)

	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	return buf.Bytes()
}
