// Per-tool "How it works" steps and FAQs, derived from the tool's real
// category and engine so every live page explains itself accurately
// without hand-writing a near-identical block per tool. The visible FAQ text
// and the FAQPage schema come from this one source, so they always match.
import type { Tool } from '@/content/registry';

const FILE_CATEGORIES = new Set(['image', 'pdf']);

function inputStep(tool: Tool, displayName: string): string {
  if (tool.category === 'image') {
    return `Add your image to ${displayName} above. JPG, PNG and WebP work in every modern browser, and you can drag and drop or paste with Ctrl+V.`;
  }
  if (tool.category === 'pdf') {
    return `Add your PDF to ${displayName} above. You can drag and drop it, or paste a copied file with Ctrl+V.`;
  }
  if (tool.category === 'calculators' || tool.category === 'student') {
    return `Type your numbers into ${displayName} above. The result updates as you type, so there is nothing to submit.`;
  }
  return `Type or paste your input into ${displayName} above. The result updates as you type, so there is nothing to submit.`;
}

// One practical note per tool family, so pages do not all read the same.
// Each note is a real limit or habit of that kind of tool, not filler.
const NOTES: Record<string, string> = {
  'compress-image-to-exact-size': 'Portals usually mean kilobytes as 1,024 bytes, so the result aims just under your target rather than exactly on it. Check the final size shown before you submit.',
  'photo-size-for-online-forms': 'Use a recent, plain-background photo and keep your face centred. If the portal also asks for a signature, prepare that separately so both files meet their own limits.',
  'passport-photo-maker': 'Print the A4 sheet at 100 percent scale, not fit to page, or the photo size on paper will be wrong.',
  'heic-to-jpg': 'Conversion is one way. Keep the original HEIC if you may want the smaller file or Apple editing data later.',
  'image-to-text': 'OCR reads clean, straight, well lit text best. A blurry or angled photo will produce mistakes, so proofread names and numbers.',
  'protect-pdf': 'There is no password recovery here. If you forget the password, nobody, including FreeFixBox, can open the file for you.',
  'sign-pdf': 'This places a picture of your signature on the page. It is not a certified digital signature and some official processes will not accept it.',
  'qr-code-generator': 'Test the printed code with your own phone before you share it widely, especially with a centre logo or light colours.',
  'wifi-qr-code-generator': 'Anyone who can see the code can join the network. Print it for guests, not for a public wall, and change the password if it spreads.',
  'password-generator': 'Length beats cleverness. A long passphrase you can type is stronger than a short password full of symbols.',
  'jwt-decoder': 'Decoding only reads the token. It does not prove the signature is valid, so never trust a decoded token on its own.',
  'zakat-calculator': 'Gold and silver prices change daily, so enter today\'s rate. For a final figure on a complex case, confirm with a scholar you trust.',
  'barcode-generator': 'A barcode you generate here scans fine, but selling through retailers needs an official GS1 number registered to your business.',
  'invoice-generator': 'Check the invoice number, dates and bank details before sending. The PDF is made on your device, so no copy is kept here.',
  'voice-notes': 'Short sentences with pauses transcribe better than fast speech, and a quiet room matters more than a good microphone.',
};
const CATEGORY_NOTES: Record<string, string> = {
  image: 'Keep your original file. Most edits here cannot be undone once you close the tab, and the original is your way back.',
  pdf: 'Open the downloaded PDF and flick through it before you send it on. Page order and cropped edges are easy to check and hard to fix later.',
  text: 'Your text stays in this tab. Closing it clears everything, so copy the result before you leave.',
  creator: 'Treat the output as a draft. The version that sounds like you will always do better than the first one generated.',
  developer: 'Check the output against your own test case before it goes near production. Small format differences cause most bugs.',
  student: 'Universities round and weight grades differently. If a result decides something important, confirm the method your institution uses.',
  calculators: 'The answer is only as good as the numbers entered. Rates, fees and rounding in the real world can move the final figure.',
};
function noteStep(tool: Tool): string {
  if (tool.slug === 'voice-notes') return NOTES[tool.slug];
  return NOTES[tool.slug] ?? CATEGORY_NOTES[tool.category] ?? 'Nothing is uploaded. The whole tool runs in your browser on your own device.';
}
function outputStep(tool: Tool): string {
  if (FILE_CATEGORIES.has(tool.category)) {
    return 'Choose your options, check the preview or result list, then download the finished file. Batch tools give you every file at once.';
  }
  return 'Adjust the options until the result looks right, then copy it with one click.';
}

export function howToSteps(tool: Tool, displayName: string = tool.name): string[] {
  return [
    inputStep(tool, displayName),
    outputStep(tool),
    noteStep(tool),
  ];
}

export function toolFaqs(tool: Tool, displayName: string = tool.name): Array<{ q: string; a: string }> {
  const faqs = [
    {
      q: `Is ${displayName} really free?`,
      a: `Yes, all of it. No sign-up, no watermark and no daily limit. The work happens on your device instead of a paid server, which is why there is nothing to charge for.`,
    },
    {
      q: FILE_CATEGORIES.has(tool.category)
        ? 'Are my files uploaded to a server?'
        : 'Is anything I type sent to a server?',
      a: FILE_CATEGORIES.has(tool.category)
        ? 'No. Your files never leave your device. The tool runs entirely in your browser, which is also why there is no file-size paywall and no queue.'
        : tool.slug === 'voice-notes'
          ? 'Your typed notes stay in this tab. Dictated audio is different: in Chrome, speech recognition uses Google speech services, and other browsers may use their own provider, so audio may leave your device for recognition, as stated on the tool before you start.'
          : tool.slug === 'text-to-speech'
            ? 'A device voice reads on your device. A voice marked online in the tool is provided by your browser maker, so text read with it may be sent to that provider, as stated on the tool.'
          : 'No. Everything you type stays in your browser tab. Nothing is sent anywhere, and closing the tab clears it.',
    },
  ];
  if (tool.slug === 'remove-solid-background') {
    faqs.push({
      q: 'Is this an AI background remover?',
      a: 'No, and it does not pretend to be. It removes one plain solid colour, which is exactly right for product photos, logos and screenshots on a white or single-colour background. Cutting a person out of a busy photo needs an AI model; that tool is still in testing here because the available models are very large downloads or carry licences that do not fit a free site.',
    });
    faqs.push({
      q: 'The edge looks rough or some background is left. What do I change?',
      a: 'Click the background in the preview so the exact colour is picked. Raise tolerance if background patches remain, lower it if the subject edge is being eaten, and raise feather a little for a softer edge.',
    });
  } else if (tool.engine.endsWith('-lazy')) {
    faqs.push({
      q: 'Why does this tool download something the first time?',
      a: 'Its engine is large, so it only downloads when you first run the tool instead of slowing down every page. After that first use your browser keeps it cached. The download is the tool itself; your file still never leaves your device.',
    });
  } else if (FILE_CATEGORIES.has(tool.category)) {
    faqs.push({
      q: 'Is there a file size or batch limit?',
      a: 'There is no artificial limit and no paid tier to unlock one. Very large files are bounded only by your device memory, because everything is processed locally.',
    });
  } else {
    faqs.push({
      q: 'Do I need an account to use it?',
      a: 'No account, no email and no sign-up. Open the page and use the tool. Favourites and recent tools, if you use them, are saved only in your own browser.',
    });
  }
  return faqs;
}
