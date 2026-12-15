declare module "imagetracerjs" {
  type Options = Record<string, string | number | boolean>;
  const ImageTracer: { imagedataToSVG(imgd: { width: number; height: number; data: Uint8ClampedArray | Uint8Array }, options?: Options | string): string };
  export default ImageTracer;
}
