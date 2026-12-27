declare module "pdf-parse" {
  interface PdfData {
    numpages: number;
    text: string;
  }
  function pdfParse(dataBuffer: Buffer): Promise<PdfData>;
  export default pdfParse;
}
