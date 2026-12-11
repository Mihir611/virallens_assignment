import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

export interface ExtractedPage {
    pageNumber: number;
    text: string;
}

export async function extractPdf(buffer: Buffer): Promise<ExtractedPage[]> {
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer)});
    const pdf = await loadingTask.promise;
    const pages: ExtractedPage[] = [];

    try {
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
            const page = await pdf.getPage(pageNumber);
            const textContent = await page.getTextContent();

            const text = textContent.items.map((item) => {
                if (!("str" in item)) return "";
                return item.str + (item.hasEOL ? "\n" : "");
            }).join("")
                .replace(/[ \t]+/g, " ")
                .replace(/\n{3,}/g, "\n\n")
                .trim();

            pages.push({ pageNumber, text });
            page.cleanup();
        }
        return pages;
    } finally {
        await loadingTask.destroy();
    }
}