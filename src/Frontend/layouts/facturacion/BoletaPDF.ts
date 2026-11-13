import html2pdf from "html2pdf.js";

interface GenerarPDFOptions {
  filename: string;
  html: string;
}

export const generarPDF = async ({ filename, html }: GenerarPDFOptions): Promise<void> => {
  const tempElement = document.createElement('div');
  // html2canvas puede producir un lienzo vacío cuando el nodo está miles de
  // píxeles fuera del viewport. Lo mantenemos renderizable, pero detrás de la
  // aplicación y sin interacción.
  tempElement.style.position = 'fixed';
  tempElement.style.left = '0';
  tempElement.style.top = '0';
  tempElement.style.width = '760px';
  tempElement.style.zIndex = '-2147483647';
  tempElement.style.pointerEvents = 'none';
  tempElement.style.background = '#ffffff';
  tempElement.innerHTML = html;
  document.body.appendChild(tempElement);

  try {
    const options = {
      margin: 10,
      filename: filename,
      image: { 
        type: 'jpeg' as const,
        quality: 0.98 
      },
      html2canvas: { 
        scale: 2,
        useCORS: true,
        letterRendering: true,
        logging: false,
        allowTaint: true,
        foreignObjectRendering: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 800,
      },
      jsPDF: { 
        unit: 'mm' as const,
        format: 'a4',
        orientation: 'portrait' as const,
        compress: true
      }
    };

    await document.fonts?.ready;
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    await html2pdf()
      .set(options)
      .from(tempElement)
      .save();

  } catch (error) {
    console.error('Error al generar el PDF:', error);
    throw new Error(
      error instanceof Error 
        ? error.message 
        : 'Hubo un error al generar el PDF. Por favor, intenta de nuevo.'
    );
  } finally {
    if (document.body.contains(tempElement)) {
      document.body.removeChild(tempElement);
    }
  }
};

