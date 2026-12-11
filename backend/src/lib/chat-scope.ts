const scamContext = /\b(?:scam(?:mer|med|ming|s)?|fraud(?:ulent)?|phish(?:ing)?|suspicious|impersonat\w*|fake (?:receipt|seller|listing)|account takeover|na-scam|budol)\b/i;
const requestStart = /^(?:(?:please|hey|hi|hello)[,!\s]+)*(?:(?:can|could|would|will) you\s+)?/i;
const coding = /^(?:(?:c\+\+|c#|python|java(?:script)?|typescript|rust|php|golang|html|sql)\s+(?:codes?|program|script)\b|(?:write|give|generate|make|show|send|provide|create|teach|help|debug|fix|explain)\b[\s\S]*\b(?:c\+\+|c#|python|java(?:script)?|typescript|rust|php|golang|html|sql|source code|code snippets?|programming)(?![\w+#])|(?:write|build|create|make)\s+(?:(?:me|us)\s+)?(?:a function|a program|an app|a website)\b)/i;
const creative = /^(?:write|compose|give|tell|make|generate|create)\b.{0,70}\b(?:a (?:poem|story|joke|song|rap|recipe|cover letter|resume|screenplay)|an essay|song lyrics|bedtime stories)\b/i;
const homework = /^(?:(?:help|do|finish|answer|solve)\b.{0,55}\b(?:my homework|my assignment|this equation|this math problem)\b|(?:what(?:'s| is)\s+)?\d+\s*[+×÷*/-]\s*\d+\s*[?=]?$)/i;
const trivia = /^(?:what(?:'s| is) the capital of|who won the|who (?:invented|discovered))\b/i;
const everyday = /^(?:what(?:'s| is) the weather|what time is it|will it rain|what should (?:i|we) (?:cook|eat|wear)|how (?:do|can) i (?:cook|bake|roast|grill)\b|(?:give|show|find)\s+(?:(?:me|us)\s+)?(?:a|some)\s+(?:recipes?|workouts?)\b)/i;
const recommendations = /^(?:(?:recommend|suggest)\s+(?:(?:me|us)\s+)?(?:a|an|some|the best)\s+|(?:what|which)\s+)(?:movies?|films?|tv shows?|anime|songs?|albums?|video games?|restaurants?|books?)\b/i;
const planning = /^(?:plan\s+(?:(?:me|us)\s+)?(?:a|an|my|our)\s+(?:trip|holiday|vacation|workout)\b|(?:create|make|give|write)\s+(?:(?:me|us)\s+)?(?:a|an)\s+(?:travel itinerary|meal plan|workout plan)\b)/i;

export const offTopicReply = "I can help you check a suspicious message, payment request, or account, and draft a scam report. What would you like me to check?";

export function offTopicCategory(text: string) {
  const request = text.replace(requestStart, "").trim();
  if (scamContext.test(request)) return null;
  if (coding.test(request)) return "coding";
  if (creative.test(request)) return "creative_writing";
  if (homework.test(request)) return "homework";
  if (trivia.test(request)) return "general_knowledge";
  if (everyday.test(request)) return "everyday_questions";
  if (recommendations.test(request)) return "recommendations";
  if (planning.test(request)) return "personal_planning";
  return null;
}
