export interface ToolFailureCopy {
  heading: string;
  body: string;
  reloadFirst: boolean;
}

export declare function isChunkLoadError(error: unknown): boolean;
export declare function toolFailureCopy(error: unknown): ToolFailureCopy;
