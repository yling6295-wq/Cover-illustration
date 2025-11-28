
import { PaperData } from "../types";

export const fetchPaperFromDoi = async (doiInput: string): Promise<Partial<PaperData>> => {
  // Clean the DOI (remove URL parts if pasted)
  const cleanDoi = doiInput
    .replace(/^(https?:\/\/)?(dx\.)?doi\.org\//, '')
    .trim();

  if (!cleanDoi) {
    throw new Error("Invalid DOI format");
  }

  try {
    const response = await fetch(`https://api.crossref.org/works/${cleanDoi}`);
    
    if (!response.ok) {
      if (response.status === 404) throw new Error("DOI not found.");
      throw new Error("Failed to fetch DOI data.");
    }

    const data = await response.json();
    const item = data.message;

    // specific parsing for CrossRef format
    const title = item.title?.[0] || "";
    const journal = item['container-title']?.[0] || item.publisher || "";
    
    // map authors
    const authors = item.author
      ? item.author.map((a: any) => `${a.given || ''} ${a.family || ''}`.trim()).join(", ")
      : "";

    // CrossRef rarely provides full abstracts, but we check 'abstract' field (often XML)
    // We will strip HTML/XML tags if present
    let abstract = item.abstract || "";
    if (abstract) {
      abstract = abstract.replace(/<[^>]*>?/gm, ''); // simple strip tags
    }

    return {
      title,
      authors,
      journal,
      abstract // might be empty
    };
  } catch (error) {
    console.error("DOI Fetch Error:", error);
    throw error;
  }
};
