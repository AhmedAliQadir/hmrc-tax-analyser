declare module "pdf-parse" {
  interface PdfData {
    text: string;
    numpages: number;
    info: Record<string, any>;
  }
  function pdfParse(buffer: Buffer): Promise<PdfData>;
  export = pdfParse;
}

declare module "csv-parse/sync" {
  export function parse(input: string | Buffer, options?: Record<string, any>): any[];
}
