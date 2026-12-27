import { Box, Typography } from "@mui/material";
import { canActInProject, canOpenAdmin } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { fetchAgent } from "../api";
import { AdminPage } from "../admin/AdminPage";
import { AgentPage } from "../agent/AgentPage";
import { IntegrationCreatePage } from "../integrations/IntegrationCreatePage";
import { IntegrationEditPage } from "../integrations/IntegrationEditPage";
import { IntegrationsPage } from "../integrations/IntegrationsPage";
import { DatabasePage } from "../database/DatabasePage";
import { LogsPage } from "../logs/LogsPage";
import { ProjectCreatePage } from "../projects/ProjectCreatePage";
import { ProjectEditPage } from "../projects/ProjectEditPage";
import { ProjectOverviewPage } from "../projects/ProjectOverviewPage";
import { ProjectAccessPage } from "../projects/ProjectAccessPage";
import { ProjectSectionPage } from "../projects/ProjectSectionPage";
import { TestrunResultsPage } from "../results/TestrunResultsPage";
import { TestrunTimelinePage } from "../results/TestrunTimelinePage";
import { StatsPage } from "../stats/StatsPage";
import { TestcasesPage } from "../testcases/TestcasesPage";
import { TestRunsPage } from "../test-runs/TestRunsPage";
import { TestrunsPage } from "../testruns/TestrunsPage";
import { TestBasketProvider } from "../testruns/TestBasket";
import { TestBasketPanel } from "../testruns/TestBasketPanel";
import { QarantineHistoryEventPage } from "../qarantine/QarantineHistoryEventPage";
import { QarantineHistoryPage } from "../qarantine/QarantineHistoryPage";
import { QarantinePage } from "../qarantine/QarantinePage";
import { ProjectsPage } from "../projects/ProjectsPage";
import { GroupCreatePage } from "../users/GroupCreatePage";
import { GroupEditPage } from "../users/GroupEditPage";
import { ProfilePage } from "../users/ProfilePage";
import { UserCreatePage } from "../users/UserCreatePage";
import { UserEditPage } from "../users/UserEditPage";
import { UserProfilePage } from "../users/UserProfilePage";
import { UsersPage } from "../users/UsersPage";
import { surfacePadding } from "../theme/theme";
import type { AppUser } from "../user/user";
import { ChatPanel, ChatReveal } from "./ChatPanel";
import {
  chatModeAfterReveal,
  chatModes,
  chatPresentation,
  chatRestoreMode,
  chatView,
  navModes,
  groupIdFromPath,
  integrationIdFromPath,
  isProjectSectionPage,
  pageForPath,
  pageTitle,
  projectIdFromPath,
  statsTestcaseIdFromPath,
  testcaseIdFromPath,
  testcasePageIdFromPath,
  testRunIdFromPath,
  testrunIdFromPath,
  qarantineHistoryEventIdFromPath,
  profileUserIdFromPath,
  userIdFromPath,
  readChatRestore,
  readChatWidth,
  readCrown,
  readChoice,
  storageKeys,
  type ChatMode,
  type ChatVisibleMode,
  type NavMode,
} from "./layout";
import { SideNav } from "./SideNav";
import { TopBar } from "./TopBar";
import { useChat } from "./useChat";
import { usePath } from "./usePath";

export function Shell({ user }: { user: AppUser }) {
  return <TestBasketProvider key={user.id} userId={user.id}><ShellContent user={user} /></TestBasketProvider>;
}

function ShellContent({ user }: { user: AppUser }) {
  const { path, search, navigate } = usePath();
  const agent = useQuery({ queryKey: ["agent"], queryFn: fetchAgent, retry: false });
  const [navMode, setNavMode] = useState<NavMode>(() =>
    readChoice(localStorage, storageKeys.nav, navModes, "full"),
  );
  const [chatMode, setChatMode] = useState<ChatMode>(() =>
    readChoice(localStorage, storageKeys.chat, chatModes, "docked"),
  );
  const [chatRestore, setChatRestore] = useState<ChatVisibleMode>(() =>
    readChatRestore(localStorage, storageKeys.chatRestore),
  );
  const [chatWidth, setChatWidth] = useState(() => readChatWidth(localStorage, storageKeys.chatWidth));
  const [crown, setCrown] = useState(() => readCrown(localStorage, storageKeys.crown));
  const page = pageForPath(path);
  const conversation = useChat(chatView(path, page), crown, user.id);
  const chat = chatPresentation(agent.data?.configured === true, chatMode);
  const projectId = projectIdFromPath(path);

  function changeNav(mode: NavMode) {
    localStorage.setItem(storageKeys.nav, mode);
    setNavMode(mode);
  }

  function changeChat(mode: ChatMode) {
    if (mode === "hidden" && chatMode !== "hidden") {
      const restore = chatRestoreMode(chatMode, chatRestore);
      localStorage.setItem(storageKeys.chatRestore, restore);
      setChatRestore(restore);
    }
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
      <TopBar
        user={user}
        path={path}
        onHome={() => navigate("/")}
        onProfile={() => navigate("/profile")}
        onNavigate={navigate}
      />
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
            overflow: page === "project-testrun" ? "hidden" : "auto",
            display: "flex",
            flexDirection: "column",
            p: `${surfacePadding}px`,
          }}
        >
          <Page page={page} path={path} search={search} user={user} onNavigate={navigate} />
        </Box>
        {chat.panel ? (
          <ChatPanel
            mode={chatMode}
            overlay={chat.overlay}
            floating={chat.floating}
            width={chatWidth}
            chat={conversation}
            crown={crown}
            onMode={changeChat}
            onWidth={changeChatWidth}
            onCrown={changeCrown}
            onNavigate={navigate}
          />
        ) : null}
        {chat.reveal ? <ChatReveal onOpen={() => changeChat(chatModeAfterReveal(chatRestore))} /> : null}
      </Box>
      {projectId && canActInProject(user.access, projectId) ? <TestBasketPanel projectId={projectId} onNavigate={navigate} /> : null}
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
  if (page === "admin") {
    if (!canOpenAdmin(user.access)) {
      return <Typography>This page is available to a global admin or a project admin.</Typography>;
    }
    return <AdminPage user={user} onNavigate={onNavigate} />;
  }
  if (page === "integrations" || page === "integration-new" || page === "integration") {
    if (!user.access.globalAdmin) {
      return <Typography>This page is available to a global admin.</Typography>;
    }
    if (page === "integration-new") {
      return <IntegrationCreatePage user={user} onNavigate={onNavigate} />;
    }
    if (page === "integration") {
      const integrationId = integrationIdFromPath(path);
      return integrationId ? (
        <IntegrationEditPage user={user} integrationId={integrationId} onNavigate={onNavigate} />
      ) : (
        <Typography>Page not found</Typography>
      );
    }
    return <IntegrationsPage user={user} onNavigate={onNavigate} />;
  }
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
  if (
    page === "projects" ||
    page === "project-new" ||
    page === "project" ||
    page === "project-edit" ||
    isProjectSectionPage(page)
  ) {
    if (page === "project-new") {
      return <ProjectCreatePage user={user} onNavigate={onNavigate} />;
    }
    if (page === "project" || page === "project-edit" || isProjectSectionPage(page)) {
      const projectId = projectIdFromPath(path);
      if (!projectId) {
        return <Typography>Page not found</Typography>;
      }
      if (page === "project-edit") {
        return <ProjectEditPage user={user} projectId={projectId} onNavigate={onNavigate} />;
      }
      if (page === "project-access") {
        return <ProjectAccessPage user={user} projectId={projectId} onNavigate={onNavigate} />;
      }
      if (page === "project-qarantine") {
        return <QarantinePage user={user} projectId={projectId} search={search} onNavigate={onNavigate} />;
      }
      if (page === "project-testruns") {
        return <TestrunsPage user={user} projectId={projectId} onNavigate={onNavigate} />;
      }
      if (page === "project-test-runs" || page === "project-test-run") {
        return <TestRunsPage user={user} projectId={projectId} search={search}
          runId={testRunIdFromPath(path) ?? undefined} onNavigate={onNavigate} />;
      }
      if (page === "project-testrun" || page === "project-testrun-timeline") {
        const testRunId = testrunIdFromPath(path);
        if (!testRunId) {
          return <Typography>Page not found</Typography>;
        }
        if (page === "project-testrun-timeline") {
          return <TestrunTimelinePage user={user} projectId={projectId} testRunId={testRunId} search={search} onNavigate={onNavigate} />;
        }
        return <TestrunResultsPage user={user} projectId={projectId} testRunId={testRunId} search={search} onNavigate={onNavigate} />;
      }
      if (page === "project-stats") {
        return (
          <StatsPage
            user={user}
            projectId={projectId}
            testcaseId={statsTestcaseIdFromPath(path) ?? undefined}
            onNavigate={onNavigate}
          />
        );
      }
      if (page === "project-testcases") {
        return (
          <TestcasesPage
            user={user}
            projectId={projectId}
            caseId={testcaseIdFromPath(path) ?? testcasePageIdFromPath(path) ?? undefined}
            search={search}
            onNavigate={onNavigate}
          />
        );
      }
      if (page === "project-qarantine-history") {
        return <QarantineHistoryPage user={user} projectId={projectId} search={search} onNavigate={onNavigate} />;
      }
      if (page === "project-qarantine-history-event") {
        const eventId = qarantineHistoryEventIdFromPath(path);
        if (!eventId) {
          return <Typography>Page not found</Typography>;
        }
        return (
          <QarantineHistoryEventPage
            user={user}
            projectId={projectId}
            eventId={eventId}
            search={search}
            onNavigate={onNavigate}
          />
        );
      }
      if (isProjectSectionPage(page)) {
        return <ProjectSectionPage user={user} projectId={projectId} title={pageTitle(page)} />;
      }
      return <ProjectOverviewPage user={user} projectId={projectId} onNavigate={onNavigate} />;
    }
    return <ProjectsPage user={user} onNavigate={onNavigate} />;
  }
  if (page === "users" || page === "user-new" || page === "user" || page === "group-new" || page === "group") {
    if (!user.access.globalAdmin && user.access.projectIds.length === 0) {
      return <Typography>This page is available to a project admin.</Typography>;
    }
    if (page === "user-new") {
      return <UserCreatePage user={user} onNavigate={onNavigate} />;
    }
    if (page === "user") {
      const userId = userIdFromPath(path);
      return userId ? <UserEditPage user={user} userId={userId} onNavigate={onNavigate} /> : <Typography>Page not found</Typography>;
    }
    if (page === "group-new") {
      return <GroupCreatePage user={user} onNavigate={onNavigate} />;
    }
    if (page === "group") {
      const groupId = groupIdFromPath(path);
      return groupId ? (
        <GroupEditPage user={user} groupId={groupId} onNavigate={onNavigate} />
      ) : (
        <Typography>Page not found</Typography>
      );
    }
    return <UsersPage user={user} onNavigate={onNavigate} />;
  }
  if (page === "user-profile") {
    const userId = profileUserIdFromPath(path);
    return userId ? (
      <UserProfilePage user={user} userId={userId} />
    ) : (
      <Typography>Page not found</Typography>
    );
  }
  if (page === "profile" || page === "home") {
    return <ProfilePage user={user} />;
  }
  if (page === "missing") {
    return <Typography>Page not found</Typography>;
  }
  return <Typography>Page not found</Typography>;
}
