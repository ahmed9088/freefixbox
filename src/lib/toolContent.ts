// Per-tool "How it works" steps and FAQs, derived from the tool's real
// category and engine so every live page explains itself accurately
// without hand-writing 122 near-identical blocks. The visible FAQ text
// and the FAQPage schema come from this one source, so they always match.
import type { Tool } from '@/content/registry';

const FILE_CATEGORIES = new Set(['image', 'pdf']);

function inputStep(tool: Tool): string {
  if (tool.category === 'image') {
    return `Add your image to ${tool.name} above. JPG, PNG and WebP work in every modern browser, and you can drag and drop or paste with Ctrl+V.`;
  }
  if (tool.category === 'pdf') {
    return `Add your PDF to ${tool.name} above. You can drag and drop it, or paste a copied file with Ctrl+V.`;
  }
  if (tool.category === 'calculators' || tool.category === 'student') {
    return `Type your numbers into ${tool.name} above. The result updates as you type, so there is nothing to submit.`;
  }
  return `Type or paste your input into ${tool.name} above. The result updates as you type, so there is nothing to submit.`;
}

function outputStep(tool: Tool): string {
  if (FILE_CATEGORIES.has(tool.category)) {
    return 'Choose your options, check the preview or result list, then download the finished file. Batch tools give you every file at once.';
  }
  return 'Adjust the options until the result looks right, then copy it with one click.';
}

export function howToSteps(tool: Tool): string[] {
  return [
    inputStep(tool),
    outputStep(tool),
    tool.slug === 'voice-notes'
      ? 'In Chrome, speech recognition uses Google speech services, so dictated audio may leave your device. The finished notes stay in this tab.'
      : 'Nothing is uploaded. The whole tool runs in your browser on your own device, so it stays private, free and without limits.',
  ];
}

export function toolFaqs(tool: Tool): Array<{ q: string; a: string }> {
  const faqs = [
    {
      q: `Is ${tool.name} really free?`,
      a: `Yes. ${tool.name} is free with no sign-up, no watermark and no daily limit. Other sites charge for batch files, bigger limits or exact-size results; FreeFixBox does not, because there is no server doing the work for you.`,
    },
    {
      q: FILE_CATEGORIES.has(tool.category)
        ? 'Are my files uploaded to a server?'
        : 'Is anything I type sent to a server?',
      a: FILE_CATEGORIES.has(tool.category)
        ? 'No. Your files never leave your device. The tool runs entirely in your browser, which is also why there is no file-size paywall and no queue.'
        : tool.slug === 'voice-notes'
          ? 'Your typed notes stay in this tab. Dictated audio is different: in Chrome, speech recognition uses Google speech services, so audio may leave your device for recognition, as stated on the tool before you start.'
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
