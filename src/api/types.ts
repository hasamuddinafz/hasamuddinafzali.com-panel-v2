import type { components } from "./schema";

export type Schemas = components["schemas"];

export type User = Schemas["UserDto"];
export type Media = Schemas["MediaDto"];
export type Post = Schemas["PostDto"];
export type PostListItem = Schemas["PostListItemDto"];
export type Project = Schemas["ProjectDto"];
export type ProjectListItem = Schemas["ProjectListItemDto"];
export type Tag = Schemas["TagDto"];
export type Cv = Schemas["CvDto"];
export type MessageListItem = Schemas["MessageListItemDto"];
export type Message = Schemas["MessageDto"];
export type ContentStatus = Schemas["ContentStatus"];
export type MessageStatus = Schemas["MessageStatus"];
export type ProjectCategory = Schemas["ProjectCategory"];
export type ContentType = Schemas["ContentType"];
