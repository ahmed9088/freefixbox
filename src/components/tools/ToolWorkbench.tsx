'use client';
// Every tool engine is code-split: a tool page downloads only its own
// module, and the homepage downloads none of them. Registry status must
// match this map (scripts/validate-registry.mjs enforces it).
import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { Preset } from './ImageTools';
import ToolErrorBoundary from './ToolErrorBoundary';

export function ToolSkeleton() {
  return (
    <div className="tool-skeleton" aria-live="polite" aria-label="Loading the tool">
      <span className="skeleton-line skeleton-label" />
      <span className="skeleton-line skeleton-input" />
      <span className="skeleton-line skeleton-input" />
      <span className="skeleton-line skeleton-button" />
      <span className="sr-only">Loading the tool</span>
    </div>
  );
}

const lazy = (load: () => Promise<ComponentType<{ preset?: Preset }>>) =>
  dynamic(load, { loading: () => <ToolSkeleton /> });

/** Slugs with a real, tested engine in this codebase. */
export const LIVE_TOOL_COMPONENTS: Record<string, ComponentType<{ preset?: Preset }>> = {
  'word-counter': lazy(() => import('./TextTools').then((m) => m.WordCounter)),
  'case-converter': lazy(() => import('./TextTools').then((m) => m.CaseConverter)),
  'remove-duplicate-lines': lazy(() => import('./TextTools').then((m) => m.RemoveDuplicateLines)),
  'slug-generator': lazy(() => import('./TextTools').then((m) => m.SlugGenerator)),
  'lorem-ipsum-generator': lazy(() => import('./TextTools').then((m) => m.LoremIpsumGenerator)),
  'json-formatter': lazy(() => import('./DevTools').then((m) => m.JsonFormatter)),
  'base64-encode-decode': lazy(() => import('./DevTools').then((m) => m.Base64Tool)),
  'url-encoder-decoder': lazy(() => import('./DevTools').then((m) => m.UrlEncoderTool)),
  'uuid-generator': lazy(() => import('./DevTools').then((m) => m.UuidGenerator)),
  'password-generator': lazy(() => import('./DevTools').then((m) => m.PasswordGenerator)),
  'timestamp-converter': lazy(() => import('./DevTools').then((m) => m.TimestampConverter)),
  'qr-code-generator': lazy(() => import('./CreatorTools').then((m) => m.QrCodeGenerator)),
  'hashtag-generator': lazy(() => import('./CreatorTools').then((m) => m.HashtagGenerator)),
  'youtube-title-generator': lazy(() => import('./CreatorTools').then((m) => m.YoutubeTitleGenerator)),
  'percentage-calculator': lazy(() => import('./CalcTools').then((m) => m.PercentageCalculator)),
  'age-calculator': lazy(() => import('./CalcTools').then((m) => m.AgeCalculator)),
  'bmi-calculator': lazy(() => import('./CalcTools').then((m) => m.BmiCalculator)),
  'emi-calculator': lazy(() => import('./CalcTools').then((m) => m.EmiCalculator)),
  'unit-converter': lazy(() => import('./CalcTools').then((m) => m.UnitConverter)),
  'color-converter': lazy(() => import('./CalcTools').then((m) => m.ColorConverter)),
  'gpa-calculator': lazy(() => import('./CalcTools').then((m) => m.GpaCalculator)),
  'image-compressor': lazy(() => import('./ImageTools').then((m) => m.ImageCompressor)),
  'compress-image-to-exact-size': lazy(() => import('./ImageTools').then((m) => m.ExactSizeImage)),
  'image-resizer': lazy(() => import('./ImageTools').then((m) => m.ImageResizer)),
  'image-converter': lazy(() => import('./ImageTools').then((m) => m.ImageConverter)),
  'photo-size-for-online-forms': lazy(() => import('./ImageTools').then((m) => m.PhotoSizeForForms)),
  'merge-pdf': lazy(() => import('./PdfTools').then((m) => m.MergePdf)),
  'split-pdf': lazy(() => import('./PdfTools').then((m) => m.SplitPdf)),
  'organize-pdf': lazy(() => import('./PdfTools').then((m) => m.OrganizePdf)),
  'sign-pdf': lazy(() => import('./PdfTools').then((m) => m.SignPdf)),
  'image-to-pdf': lazy(() => import('./PdfTools').then((m) => m.ImageToPdf)),
  'compress-pdf-to-exact-size': lazy(() => import('./PdfTools').then((m) => m.ExactSizePdf)),
  'pdf-to-jpg': lazy(() => import('./PdfTools').then((m) => m.PdfToJpg)),
  'character-counter': lazy(() => import('./MoreTools').then((m) => m.CharacterCounter)),
  'reading-time-calculator': lazy(() => import('./MoreTools').then((m) => m.ReadingTimeCalculator)),
  'sort-lines': lazy(() => import('./MoreTools').then((m) => m.SortLines)),
  'remove-extra-spaces': lazy(() => import('./MoreTools').then((m) => m.RemoveExtraSpaces)),
  'find-and-replace-text': lazy(() => import('./MoreTools').then((m) => m.FindAndReplace)),
  'extract-emails-and-urls': lazy(() => import('./MoreTools').then((m) => m.ExtractEmailsUrls)),
  'word-frequency-counter': lazy(() => import('./MoreTools').then((m) => m.WordFrequency)),
  'text-diff-checker': lazy(() => import('./MoreTools').then((m) => m.TextDiffChecker)),
  'roman-numerals': lazy(() => import('./MoreTools').then((m) => m.RomanNumerals)),
  'number-to-words': lazy(() => import('./MoreTools').then((m) => m.NumberToWords)),
  'csv-to-json': lazy(() => import('./MoreTools').then((m) => m.CsvToJson)),
  'json-to-csv': lazy(() => import('./MoreTools').then((m) => m.JsonToCsv)),
  'hash-generator': lazy(() => import('./DevTools').then((m) => m.HashGenerator)),
  'jwt-decoder': lazy(() => import('./DevTools').then((m) => m.JwtDecoder)),
  'regex-tester': lazy(() => import('./MoreTools').then((m) => m.RegexTester)),
  'html-entity-encoder': lazy(() => import('./MoreTools').then((m) => m.HtmlEntityEncoder)),
  'markdown-preview': lazy(() => import('./MoreTools').then((m) => m.MarkdownPreview)),
  'cron-expression-parser': lazy(() => import('./DevTools').then((m) => m.CronExplainer)),
  'meta-tag-generator': lazy(() => import('./DevTools').then((m) => m.MetaTagGenerator)),
  'robots-txt-generator': lazy(() => import('./MoreTools').then((m) => m.RobotsTxtGenerator)),
  'discount-calculator': lazy(() => import('./CalcTools').then((m) => m.DiscountCalculator)),
  'compound-interest-calculator': lazy(() => import('./CalcTools').then((m) => m.CompoundInterestCalculator)),
  'marks-percentage-calculator': lazy(() => import('./MoreTools').then((m) => m.MarksPercentageCalculator)),
  'cgpa-calculator': lazy(() => import('./MoreTools').then((m) => m.CgpaCalculator)),
  'date-difference-calculator': lazy(() => import('./CalcTools').then((m) => m.DateDifferenceCalculator)),
  'aspect-ratio-calculator': lazy(() => import('./MoreTools').then((m) => m.AspectRatioCalculator)),
  'file-size-converter': lazy(() => import('./MoreTools').then((m) => m.FileSizeConverter)),
  'whatsapp-link-generator': lazy(() => import('./MoreTools').then((m) => m.WhatsappLinkGenerator)),
  'username-generator': lazy(() => import('./CreatorTools').then((m) => m.UsernameGenerator)),
  'bio-generator': lazy(() => import('./MoreTools').then((m) => m.BioGenerator)),
  'gradient-generator': lazy(() => import('./CreatorTools').then((m) => m.GradientGenerator)),
  'color-palette-generator': lazy(() => import('./CreatorTools').then((m) => m.ColorPaletteGenerator)),
  'crop-image': lazy(() => import('./Wave4ImageTools').then((m) => m.CropImage)),
  'rotate-flip-image': lazy(() => import('./Wave4ImageTools').then((m) => m.RotateFlipImage)),
  'add-watermark-to-image': lazy(() => import('./Wave4ImageTools').then((m) => m.WatermarkImage)),
  'add-border-to-image': lazy(() => import('./Wave4ImageTools').then((m) => m.BorderImage)),
  'blur-image': lazy(() => import('./Wave4ImageTools').then((m) => m.BlurImage)),
  'passport-photo-maker': lazy(() => import('./Wave4ImageTools').then((m) => m.PassportPhotoMaker)),
  'signature-resizer': lazy(() => import('./Wave4ImageTools').then((m) => m.SignatureResizer)),
  'remove-image-metadata': lazy(() => import('./Wave4ImageTools').then((m) => m.RemoveImageMetadata)),
  'image-color-picker': lazy(() => import('./Wave4ImageTools').then((m) => m.ImageColorPicker)),
  'favicon-generator': lazy(() => import('./Wave4ImageTools').then((m) => m.FaviconGenerator)),
  'image-collage-maker': lazy(() => import('./Wave4ImageTools').then((m) => m.ImageCollageMaker)),
  'svg-to-png': lazy(() => import('./Wave4ImageTools').then((m) => m.SvgToPng)),
  'social-media-image-resizer': lazy(() => import('./Wave4ImageTools').then((m) => m.SocialMediaImageResizer)),
  'compress-pdf': lazy(() => import('./Wave4PdfTools').then((m) => m.CompressPdf)),
  'rotate-pdf': lazy(() => import('./Wave4PdfTools').then((m) => m.RotatePdf)),
  'add-page-numbers-to-pdf': lazy(() => import('./Wave4PdfTools').then((m) => m.AddPageNumbersPdf)),
  'add-watermark-to-pdf': lazy(() => import('./Wave4PdfTools').then((m) => m.AddWatermarkPdf)),
  'extract-text-from-pdf': lazy(() => import('./Wave4PdfTools').then((m) => m.ExtractTextPdf)),
  'edit-pdf-metadata': lazy(() => import('./Wave4PdfTools').then((m) => m.EditPdfMetadata)),
  'crop-pdf': lazy(() => import('./Wave4PdfTools').then((m) => m.CropPdf)),
  'delete-pdf-pages': lazy(() => import('./Wave4PdfTools').then((m) => m.DeletePdfPages)),
  'extract-pdf-pages': lazy(() => import('./Wave4PdfTools').then((m) => m.ExtractPdfPages)),
  'wifi-qr-code-generator': lazy(() => import('./CreatorTools').then((m) => m.WifiQrGenerator)),
  'readability-checker': lazy(() => import('./Wave5Tools').then((m) => m.ReadabilityChecker)),
  'keyword-density-checker': lazy(() => import('./Wave5Tools').then((m) => m.KeywordDensityChecker)),
  'html-to-markdown': lazy(() => import('./Wave5Tools').then((m) => m.HtmlToMarkdown)),
  'utm-builder': lazy(() => import('./CreatorTools').then((m) => m.UtmBuilder)),
  'caption-generator': lazy(() => import('./CreatorTools').then((m) => m.CaptionGenerator)),
  'instagram-caption-formatter': lazy(() => import('./Wave5Tools').then((m) => m.InstagramCaptionFormatter)),
  'emoji-picker': lazy(() => import('./CreatorTools').then((m) => m.EmojiPicker)),
  'sql-formatter': lazy(() => import('./Wave5Tools').then((m) => m.SqlFormatter)),
  'xml-formatter': lazy(() => import('./Wave5Tools').then((m) => m.XmlFormatter)),
  'yaml-to-json': lazy(() => import('./Wave5Tools').then((m) => m.YamlToJson)),
  'signature-size-for-online-forms': lazy(() => import('./Wave5FileTools').then((m) => m.SignatureSizeForForms)),
  'document-scanner': lazy(() => import('./Wave5FileTools').then((m) => m.DocumentScanner)),
  'attendance-calculator': lazy(() => import('./CalcTools').then((m) => m.AttendanceCalculator)),
  'grade-calculator': lazy(() => import('./Wave5Tools').then((m) => m.GradeCalculator)),
  'citation-generator': lazy(() => import('./Wave5Tools').then((m) => m.CitationGenerator)),
  'time-zone-converter': lazy(() => import('./Wave5Tools').then((m) => m.TimeZoneConverter)),
  'number-base-converter': lazy(() => import('./Wave5Tools').then((m) => m.NumberBaseConverter)),
  'extract-images-from-pdf': lazy(() => import('./Wave5FileTools').then((m) => m.ExtractImagesFromPdf)),
  'text-to-speech': lazy(() => import('./Wave5Tools').then((m) => m.TextToSpeech)),
  'voice-notes': lazy(() => import('./Wave5Tools').then((m) => m.VoiceNotes)),
  'image-to-base64': lazy(() => import('./Wave5FileTools').then((m) => m.ImageToBase64)),
  'base64-to-image': lazy(() => import('./Wave5FileTools').then((m) => m.Base64ToImage)),
  'css-minifier': lazy(() => import('./DevTools').then((m) => m.CssMinifier)),
  'javascript-minifier': lazy(() => import('./Wave5Tools').then((m) => m.JavascriptMinifier)),
  'sitemap-generator': lazy(() => import('./Wave5Tools').then((m) => m.SitemapGenerator)),
  'htaccess-generator': lazy(() => import('./Wave5Tools').then((m) => m.HtaccessGenerator)),
  'gst-calculator': lazy(() => import('./CalcTools').then((m) => m.GstCalculator)),
  'loan-calculator': lazy(() => import('./Wave5Tools').then((m) => m.LoanCalculator)),
  'screen-ppi-calculator': lazy(() => import('./Wave5Tools').then((m) => m.ScreenPpiCalculator)),
  'heic-to-jpg': lazy(() => import('./HeavyTools').then((m) => m.HeicToJpg)),
  'image-to-text': lazy(() => import('./HeavyTools').then((m) => m.ImageToTextOcr)),
  'protect-pdf': lazy(() => import('./HeavyTools').then((m) => m.ProtectPdf)),
  'social-media-size-checker': lazy(() => import('./CreatorTools').then((m) => m.SocialMediaSizeChecker)),
  'remove-solid-background': lazy(() => import('./SolidBgTool').then((m) => m.RemoveSolidBackground)),
  'zakat-calculator': lazy(() => import('./NewTools').then((m) => m.ZakatCalculator)),
  'barcode-generator': lazy(() => import('./NewTools').then((m) => m.BarcodeGenerator)),
  'invoice-generator': lazy(() => import('./NewTools').then((m) => m.InvoiceGenerator)),
};

export default function ToolWorkbench({ slug, preset }: { slug: string; preset?: Preset }) {
  const Tool = LIVE_TOOL_COMPONENTS[slug];
  if (!Tool) {
    // The registry validator keeps live slugs and this map in step, so
    // this should never render. If it ever does, say so plainly instead
    // of leaving an empty space where the tool should be.
    return (
      <section className="panel tool-panel" aria-label="Tool">
        <div className="tool-fallback" role="alert">
          <h2 className="tool-fallback-heading">This tool is not available</h2>
          <p className="muted">
            The tool could not be found in this version of the site.
            Reload the page, or pick another tool from the list.
          </p>
          <div className="tool-actions">
            <a className="btn" href="/tools/">Browse all tools</a>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="panel tool-panel" aria-label="Tool">
      {/* Keyed by slug so moving to another tool never carries a
          previous tool's failure state across. */}
      <ToolErrorBoundary key={slug}>
        <Tool preset={preset} />
      </ToolErrorBoundary>
      <p className="muted tool-privacy">
        {slug === 'voice-notes'
          ? 'Free, with no sign-up and no limits. Your finished notes stay in your browser; dictated audio may go to your browser maker for recognition, as stated above.'
          : slug === 'text-to-speech'
            ? 'Free, with no sign-up and no limits. Device voices read on your device; a voice marked online may send the text to your browser maker, as stated above.'
            : 'Free, with no sign-up and no limits. Everything stays in your browser and is never uploaded.'}
      </p>
    </section>
  );
}
