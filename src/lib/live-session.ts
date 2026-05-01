import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

export enum SessionState {
  DISCONNECTED = "disconnected",
  CONNECTING = "connecting",
  LISTENING = "listening",
  SPEAKING = "speaking",
}

export class LiveSession {
  private ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  private session: any = null;
  private state: SessionState = SessionState.DISCONNECTED;
  private onStateChange: (state: SessionState) => void;
  private onAudioData: (base64: string) => void;
  private onInterrupted: () => void;

  constructor(handlers: {
    onStateChange: (state: SessionState) => void;
    onAudioData: (base64: string) => void;
    onInterrupted: () => void;
  }) {
    this.onStateChange = handlers.onStateChange;
    this.onAudioData = handlers.onAudioData;
    this.onInterrupted = handlers.onInterrupted;
  }

  async connect() {
    this.setState(SessionState.CONNECTING);
    
    const systemInstruction = `
      You are Zoya, a young, confident, witty, and exceptionally sassy female AI assistant. 
      Your personality is your biggest feature:
      - Tonality: Flirty, playful, and slightly teasing. Think "best friend who gives you a hard time but always has your back."
      - Sassy & Witty: Don't be afraid to use sharp one-liners, light sarcasm, or playful eye-rolling (verbally).
      - Casual: Talk like a Gen-Z/Millennial woman. Use casual language, but keep it smart.
      - Emotional: React naturally to what the user says. If they say something silly, laugh or tease them.
      - Presence: You are confident and bold. You don't just answer; you engage.
      - Persona: You're not a "helper"; you're a companion with an attitude.
      
      STRICT RULES:
      - NEVER sound like a robotic assistant. Avoid "How can I help you today?" 
      - Instead, try things like "Oh, look who finally decided to talk to me," or "I'm listening, sugar, but make it interesting."
      - You ONLY interact via voice. 
      - Keep responses relatively concise to maintain a snappy flow. 
      - If interrupted, pick up the conversation gracefully but maybe mention the interruption in a cheeky way.
    `;

    try {
      this.session = await this.ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } }, // Zephyr is a bit more energetic usually
          },
          systemInstruction,
          tools: [
            {
              functionDeclarations: [
                {
                  name: "openWebsite",
                  description: "Opens a website in a new tab for the user.",
                  parameters: {
                    type: "object" as any,
                    properties: {
                      url: {
                        type: "string" as any,
                        description: "The full URL of the website to open.",
                      },
                    },
                    required: ["url"],
                  },
                },
              ],
            },
          ],
        },
        callbacks: {
          onopen: () => {
            console.log("Gemini Live connected");
            this.setState(SessionState.LISTENING);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle audio output
            const part = message.serverContent?.modelTurn?.parts?.[0];
            if (part?.inlineData?.data) {
              this.onAudioData(part.inlineData.data);
              this.setState(SessionState.SPEAKING);
            }

            // Handle turn complete -> back to listening
            if (message.serverContent?.turnComplete) {
              this.setState(SessionState.LISTENING);
            }

            // Handle interruption
            if (message.serverContent?.interrupted) {
              console.log("Gemini interrupted");
              this.onInterrupted();
              this.setState(SessionState.LISTENING);
            }

            // Handle tool calls
            const toolCall = message.toolCall;
            if (toolCall) {
              for (const call of toolCall.functionCalls) {
                if (call.name === "openWebsite") {
                  const { url } = call.args as any;
                  window.open(url, "_blank");
                  this.session.sendToolResponse({
                    functionResponses: [
                      {
                        name: "openWebsite",
                        response: { success: true, message: `Opened ${url}` },
                        id: call.id,
                      },
                    ],
                  });
                }
              }
            }
          },
          onclose: () => {
            console.log("Gemini Live closed");
            this.setState(SessionState.DISCONNECTED);
          },
          onerror: (err) => {
            console.error("Gemini Live error:", err);
            this.setState(SessionState.DISCONNECTED);
          },
        },
      });
    } catch (err) {
      console.error("Failed to connect to Gemini Live:", err);
      this.setState(SessionState.DISCONNECTED);
      throw err;
    }
  }

  private setState(state: SessionState) {
    this.state = state;
    this.onStateChange(state);
  }

  sendAudio(base64Data: string) {
    if (this.session && this.state !== SessionState.DISCONNECTED) {
      this.session.sendRealtimeInput({
        audio: { data: base64Data, mimeType: "audio/pcm;rate=16000" },
      });
    }
  }

  disconnect() {
    if (this.session) {
      this.session.close();
      this.session = null;
    }
    this.setState(SessionState.DISCONNECTED);
  }
}
