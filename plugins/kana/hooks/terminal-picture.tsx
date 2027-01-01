import type { ElementTable, EngineInterface } from 'claude-code'
import type { KanaLive } from '../types'

type Els = ReturnType<EngineInterface['ui']['resolve']>
type Picture = Partial<Pick<KanaLive, 'shot' | 'height' | 'rasters'>>
const PNG = 'data:image/png;base64,'

// The host shows alt text when it cannot display PNG. Half-block pixels are
// only useful for a picture without a readable layout or working controls.
export function terminalPicture(els: Els, picture: Picture, width: number, alt: string, key: string, png = false, allowRaster = true) {
  const { Raster, Image } = els as ElementTable<'terminal'>
  if (png && Image && picture.shot?.startsWith(PNG)) {
    const columns = Math.min(160, Math.max(1, Math.floor(width)))
    return <Image key={key} columns={columns} rows={Math.max(1, Math.round(columns * (picture.height ?? 900) / 2560))}
      alt={alt} source={{ png: picture.shot.slice(PNG.length) }} />
  }
  if (!allowRaster) return null
  const tile = picture.rasters?.find(item => item.columns <= width)
  return tile && Raster ? <Raster key={key} columns={tile.columns} rows={tile.rows} cells={tile.cells} /> : null
}
