import { Box, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { fetchAgent } from "../api";
import { AgentPage } from "../agent/AgentPage";
import { DatabasePage } from "../database/DatabasePage";
import { HelloPage } from "../HelloPage";
import { LogsPage } from "../logs/LogsPage";
import { ProjectCreatePage } from "../projects/ProjectCreatePage";
import { ProjectEditPage } from "../projects/ProjectEditPage";
import { ProjectOverviewPage } from "../projects/ProjectOverviewPage";
import { ProjectsPage } from "../projects/ProjectsPage";
import { UsersPage } from "../users/UsersPage";
import { surfacePadding } from "../theme/theme";
import type { AppUser } from "../user/user";
import { ChatPanel, ChatReveal } from "./ChatPanel";
import {
  chatModes,
  chatPresentation,
  chatView,
  navModes,
  pageForPath,
  projectIdFromPath,
  readChatWidth,
  readCrown,
  readChoice,
  storageKeys,
  type ChatMode,
  type NavMode,
} from "./layout";
import { SideNav } from "./SideNav";
import { TopBar } from "./TopBar";
import { useChat } from "./useChat";
import { usePath } from "./usePath";

export function Shell({ user }: { user: AppUser }) {
  const { path, search, navigate } = usePath();
  const agent = useQuery({ queryKey: ["agent"], queryFn: fetchAgent, retry: false });
  const [navMode, setNavMode] = useState<NavMode>(() =>
    readChoice(localStorage, storageKeys.nav, navModes, "full"),
  );
  const [chatMode, setChatMode] = useState<ChatMode>(() =>
    readChoice(localStorage, storageKeys.chat, chatModes, "docked"),
  );
  const [chatWidth, setChatWidth] = useState(() => readChatWidth(localStorage, storageKeys.chatWidth));
  const [crown, setCrown] = useState(() => readCrown(localStorage, storageKeys.crown));
  const page = pageForPath(path);
  const conversation = useChat(chatView(path, page), crown);
  const chat = chatPresentation(agent.data?.configured === true, chatMode);

  function changeNav(mode: NavMode) {
    localStorage.setItem(storageKeys.nav, mode);
    setNavMode(mode);
  }

  function changeChat(mode: ChatMode) {
    localStorage.setItem(storageKeys.chat, mode);
    setChatMode(mode);
  }

  function changeChatWidth(width: number) {
    localStorage.setItem(storageKeys.chatWidth, String(width));
    setChatWidth(width);
  }

  function changeCrown(next: boolean) {
    localStorage.setItem(storageKeys.crown, next ? "on" : "off");
    setCrown(next);
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <TopBar user={user} onHome={() => navigate("/")} onProfile={() => navigate("/")} />
      <Box sx={{ display: "flex", flex: 1, minHeight: 0, position: "relative" }}>
        <SideNav
          mode={navMode}
          path={path}
          access={user.access}
          onNavigate={navigate}
          onToggle={() => changeNav(navMode === "full" ? "compact" : "full")}
        />
        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            overflow: "auto",
            p: `${surfacePadding}px`,
          }}
        >
          <Page page={page} path={path} search={search} user={user} onNavigate={navigate} />
        </Box>
        {chat.panel ? (
          <ChatPanel
            mode={chatMode}
            overlay={chat.overlay}
            width={chatWidth}
            chat={conversation}
            crown={crown}
            onMode={changeChat}
            onWidth={changeChatWidth}
            onCrown={changeCrown}
            onNavigate={navigate}
          />
        ) : null}
        {chat.reveal ? <ChatReveal onOpen={() => changeChat("overlay")} /> : null}
      </Box>
    </Box>
  );
}

function Page({
  page,
  path,
  search,
  user,
  onNavigate,
}: {
  page: ReturnType<typeof pageForPath>;
  path: string;
  search: string;
  user: AppUser;
  onNavigate: (href: string) => void;
}): ReactNode {
  if (page === "agent" || page === "database" || page === "logs") {
    if (!user.access.globalAdmin) {
      return <Typography>This page is available to a global admin.</Typography>;
    }
    if (page === "agent") {
      return <AgentPage />;
    }
    if (page === "database") {
      return <DatabasePage />;
    }
    return <LogsPage search={search} onNavigate={onNavigate} />;
  }
  if (page === "projects" || page === "project-new" || page === "project" || page === "project-edit") {
    if (page === "project-new") {
      return <ProjectCreatePage user={user} onNavigate={onNavigate} />;
    }
    if (page === "project" || page === "project-edit") {
      const projectId = projectIdFromPath(path);
      if (!projectId) {
        return <Typography>Page not found</Typography>;
      }
      return page === "project-edit" ? (
        <ProjectEditPage user={user} projectId={projectId} onNavigate={onNavigate} />
      ) : (
        <ProjectOverviewPage user={user} projectId={projectId} />
      );
    }
    return <ProjectsPage user={user} onNavigate={onNavigate} />;
  }
  if (page === "users") {
    if (!user.access.globalAdmin && user.access.projectIds.length === 0) {
      return <Typography>This page is available to a project admin.</Typography>;
    }
    return <UsersPage user={user} />;
  }
  if (page === "missing") {
    return <Typography>Page not found</Typography>;
  }
  return <HelloPage user={user} />;
}
