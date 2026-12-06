import type { ComponentType } from 'react';
import type { ToolInfo } from '../tools';

export type Panel = ComponentType<{ tool: ToolInfo }>;

/**
 * Each tool's page code loads on its own, the first time it is opened (or
 * hovered on home), so the home page doesn't carry every tool.
 */
const loaders: Record<string, () => Promise<Panel>> = {
  merge: () => import('../components/merge/MergeTool').then((m) => m.MergeTool),
  split: () => import('../components/split/SplitTool').then((m) => m.SplitTool),
  rotate: () => import('../components/rotate/RotateTool').then((m) => m.RotateTool),
  organize: () => import('../components/organize/OrganizeTool').then((m) => m.OrganizeTool),
  'page-numbers': () => import('../components/numbers/NumbersTool').then((m) => m.NumbersTool),
  watermark: () => import('../components/watermark/WatermarkTool').then((m) => m.WatermarkTool),
  'pdf-to-images': () =>
    import('../components/pdf-images/PdfImagesTool').then((m) => m.PdfImagesTool),
  'extract-images': () => import('../components/extract/ExtractTool').then((m) => m.ExtractTool),
  'edit-metadata': () => import('../components/details/DetailsTool').then((m) => m.DetailsTool),
  'fill-form': () => import('../components/forms/FormTool').then((m) => m.FormTool),
  redact: () => import('../components/redact/RedactTool').then((m) => m.RedactTool),
  'images-to-pdf': () => import('../components/images/ImagesTool').then((m) => m.ImagesTool),
  sign: () => import('../components/sign/SignTool').then((m) => m.SignTool),
  'compress-pdf': () => import('../components/compress/CompressTool').then((m) => m.CompressTool),
  'compress-image': () =>
    import('../components/compress-image/CompressImageTool').then((m) => m.CompressImageTool),
  convert: () => import('../components/convert/ConvertTool').then((m) => m.ConvertTool),
  resize: () => import('../components/resize/ResizeTool').then((m) => m.ResizeTool),
  'image-watermark': () =>
    import('../components/image-mark/ImageMarkTool').then((m) => m.ImageMarkTool),
  collage: () => import('../components/collage/CollageTool').then((m) => m.CollageTool),
  screenshot: () => import('../components/shot/ShotTool').then((m) => m.ShotTool),
  palette: () => import('../components/colors/PaletteTool').then((m) => m.PaletteTool),
  favicon: () => import('../components/favicon/FaviconTool').then((m) => m.FaviconTool),
  'images-to-gif': () => import('../components/gif/GifTool').then((m) => m.GifTool),
  'image-to-text': () => import('../components/ocr/ImageTextTool').then((m) => m.ImageTextTool),
  'qr-code': () => import('../components/qr/QrTool').then((m) => m.QrTool),
  exif: () => import('../components/exif/ExifTool').then((m) => m.ExifTool),
};
const workbench = () => import('../components/drop/ToolWorkbench').then((m) => m.ToolWorkbench);

export const loaderFor = (id: string) => loaders[id] ?? workbench;

/** Start fetching a tool's page code early, e.g. when its card is hovered. */
export function prefetchTool(id: string) {
  loaderFor(id)().catch(() => {
    // Opening the tool tries again and shows what went wrong.
  });
}

/** The tool a hash URL such as "#/tools/merge?x=1" opens, if it names a known one. */
export function toolInHash(hash: string): string | null {
  const id = /^#\/tools\/([\w-]+)\/?(?:[?#]|$)/.exec(hash)?.[1];
  return id && Object.hasOwn(loaders, id) ? id : null;
}
