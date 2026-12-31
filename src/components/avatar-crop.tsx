import { useEffect, useRef, useState } from 'react'
import { Button, Dialog } from './ui'
import { m } from '~/paraglide/messages'

const VIEW = 288 // crop area on screen, px
const OUT = 512 // saved photo, px
const MAX_ZOOM = 4

interface View {
  zoom: number
  x: number // image centre minus area centre, screen px
  y: number
}

/** Square of the image seen through the crop area, in image pixels. Same maths in washhome_flutter (avatar_crop.dart). */
export function cropRect(width: number, height: number, view: View, area = VIEW) {
  const scale = (area / Math.min(width, height)) * view.zoom
  const size = area / scale
  return { sx: width / 2 - view.x / scale - size / 2, sy: height / 2 - view.y / scale - size / 2, size }
}

/** Keeps the image covering the whole crop area. */
function clamp(img: HTMLImageElement, view: View): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom))
  const scale = (VIEW / Math.min(img.naturalWidth, img.naturalHeight)) * zoom
  const maxX = (img.naturalWidth * scale - VIEW) / 2
  const maxY = (img.naturalHeight * scale - VIEW) / 2
  return { zoom, x: Math.min(maxX, Math.max(-maxX, view.x)), y: Math.min(maxY, Math.max(-maxY, view.y)) }
}

function draw(canvas: HTMLCanvasElement, img: HTMLImageElement, view: View, size: number) {
  const { sx, sy, size: s } = cropRect(img.naturalWidth, img.naturalHeight, view)
  canvas.getContext('2d')!.drawImage(img, sx, sy, s, s, 0, 0, size, size)
}

/** Drag and zoom the photo inside the circle; onDone gets the cropped JPEG. */
export function AvatarCrop({ src, onCancel, onDone }: { src: string; onCancel: () => void; onDone: (file: File) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number }>(null)
  const [img, setImg] = useState<HTMLImageElement>()
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 })

  useEffect(() => {
    const image = new Image()
    image.onload = () => setImg(image)
    image.src = src
  }, [src])

  useEffect(() => {
    if (img && canvas.current) draw(canvas.current, img, view, VIEW)
  }, [img, view])

  const move = (next: Partial<View>) => img && setView((v) => clamp(img, { ...v, ...next }))

  const done = () => {
    if (!img) return
    const out = document.createElement('canvas')
    out.width = out.height = OUT
    draw(out, img, view, OUT)
    out.toBlob((blob) => blob && onDone(new File([blob], 'avatar.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.9)
  }

  return (
    <Dialog
      open
      onClose={onCancel}
      title={m.adjust_photo()}
      description={m.drag_to_position_and_use_the_zoom()}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            {m.cancel()}
          </Button>
          <Button onClick={done} disabled={!img}>
            {m.use_photo()}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative touch-none overflow-hidden rounded-[var(--radius-card)] select-none" style={{ width: VIEW, height: VIEW }}>
          <canvas
            ref={canvas}
            width={VIEW}
            height={VIEW}
            className="cursor-grab rounded-[var(--radius-card)] bg-elevated active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerMove={(e) => {
              if (!drag.current) return
              move({ x: view.x + e.clientX - drag.current.x, y: view.y + e.clientY - drag.current.y })
              drag.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerUp={() => (drag.current = null)}
            onWheel={(e) => move({ zoom: view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1) })}
          />
          {/* Dims what falls outside the round avatar. */}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(0_0_0/0.55)] ring-2 ring-white/80" />
        </div>
        <label className="flex w-full items-center gap-3 text-sm font-medium">
          {m.zoom()}
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={view.zoom}
            onChange={(e) => move({ zoom: Number(e.target.value) })}
            className="flex-1 accent-[var(--color-primary)]"
          />
        </label>
      </div>
    </Dialog>
  )
}
