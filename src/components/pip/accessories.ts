/** Props Pip can show off, one per tool (see `accessoryFor`). */
export type PipAccessory =
  | 'chef-hat'
  | 'knife'
  | 'dough'
  | 'camera'
  | 'quill'
  | 'suitcase'
  | 'magnifier'
  | 'bubbles'
  | 'scissors'
  | 'cards'
  | 'stamp'
  | 'roller'
  | 'instant'
  | 'rod'
  | 'tag'
  | 'pencil'
  | 'marker'
  | 'reading-glass'
  | 'block'
  | 'inked-roller'
  | 'pushpin'
  | 'picture-frame'
  | 'paint-bucket'
  | 'shrink-ray'
  | 'flipbook'
  | 'sunglasses';

const ACCESSORIES: Record<string, PipAccessory> = {
  merge: 'chef-hat',
  split: 'knife',
  rotate: 'dough',
  'images-to-pdf': 'camera',
  sign: 'quill',
  'compress-pdf': 'suitcase',
  'compress-image': 'magnifier',
  convert: 'bubbles',
  resize: 'scissors',
  exif: 'sunglasses',
  organize: 'cards',
  'page-numbers': 'stamp',
  watermark: 'roller',
  'pdf-to-images': 'instant',
  'extract-images': 'rod',
  'edit-metadata': 'tag',
  'fill-form': 'pencil',
  redact: 'marker',
  'image-watermark': 'inked-roller',
  collage: 'pushpin',
  screenshot: 'picture-frame',
  palette: 'paint-bucket',
  favicon: 'shrink-ray',
  'images-to-gif': 'flipbook',
  'image-to-text': 'reading-glass',
  'qr-code': 'block',
};

/** What Pip shows off while a tool's card is hovered. */
export function accessoryFor(toolId: string | null | undefined): PipAccessory | null {
  return (toolId && ACCESSORIES[toolId]) || null;
}
