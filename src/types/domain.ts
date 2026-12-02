export type IdentityMode = 'ANONYMOUS' | 'PSEUDONYM';
export type WorkVisibility = 'PRIVATE' | 'UNLISTED' | 'PUBLIC';
export type WorkMedium = 'WRITING' | 'DRAWING' | 'PHOTOGRAPHY' | 'MIXED_MEDIA' | 'AUDIO';
export type MoodTag =
  | 'NOSTALGIC'
  | 'DREAMING'
  | 'HOPEFUL'
  | 'CONFUSED'
  | 'CALM'
  | 'INSPIRED'
  | 'REFLECTIVE';

export type ContentBlock =
  | {
      id: string;
      type: 'text';
      data: {
        html: string;
        variant?: 'prose' | 'poetry';
      };
    }
  | {
      id: string;
      type: 'image';
      data: {
        mediaId: string;
        url: string;
        altText: string;
        caption?: string;
      };
    };

export interface Persona {
  id: string;
  handle: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Work {
  id: string;
  identityMode: IdentityMode;
  persona: Pick<Persona, 'id' | 'handle' | 'displayName' | 'avatarUrl'> | null;
  visibility: WorkVisibility;
  unlistedToken?: string | null;
  medium: WorkMedium;
  title: string | null;
  summary: string | null;
  contentBlocks: ContentBlock[];
  mood: MoodTag | null;
  allowComments: boolean;
  isDraft: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}