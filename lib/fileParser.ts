
export const parseFile = async (file: File): Promise<{ text: string; name: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      const text = e.target?.result;
      if (typeof text === 'string') {
        resolve({
          name: file.name,
          text: text
        });
      } else {
        reject(new Error("Failed to read file as text"));
      }
    };

    reader.onerror = () => reject(reader.error);

    // Basic handling based on type
    if (file.type === "application/json" || file.type === "text/plain" || file.name.endsWith(".md") || file.name.endsWith(".txt")) {
      reader.readAsText(file);
    } else {
      // For PDF/Docx in a pure client-side demo without heavy libraries, 
      // we'll warn the user or attempt basic text read. 
      // In a real app, we'd use pdf.js or mammoth.js here.
      console.warn("Binary file parsing is limited in client-only mode.");
      reader.readAsText(file); 
    }
  });
};
