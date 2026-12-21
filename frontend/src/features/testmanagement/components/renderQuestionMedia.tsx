import { QuestionMedia } from "./QuestionMedia";

export function renderQuestionMediaText(text: string, context?: Record<string, string>) {
  return text.split(/(!\[(?:image|audio|video)\]\(media:\/\/[0-9a-f-]{36}\))/gi).map((part, index) => {
    const media = part.match(/^!\[(image|audio|video)\]\(media:\/\/([0-9a-f-]{36})\)$/i);
    return media ? <QuestionMedia key={index} id={media[2]} kind={media[1].toLowerCase()} context={context} /> : <span key={index}>{part}</span>;
  });
}
