import type { RootState } from './store';
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { workspaceService, WorkspaceItem, WorkspaceMemberItem } from '../lib/api/workspaceService';
import {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  AddWorkspaceMemberInput,
  UpdateMemberRoleInput,
  DeleteWorkspaceInput,
  FormerAssignee,
} from '@qlick/contracts';
import {
  getActiveWorkspaceId as getStoredActiveWorkspaceId,
  setActiveWorkspaceId as setStoredActiveWorkspaceId,
} from '../lib/storage/browserStorage';

interface WorkspaceState {
  workspaces: WorkspaceItem[];
  activeWorkspaceId: string | null;
  members: WorkspaceMemberItem[];
  /** Names for work held by people who are no longer active members. */
  formerAssignees?: FormerAssignee[];
  isLoading: boolean;
  isMembersLoading: boolean;
  isInitialized: boolean;
  error: string | null;
}

const initialState: WorkspaceState = {
  workspaces: [],
  activeWorkspaceId: getStoredActiveWorkspaceId(),
  members: [],
  formerAssignees: [],
  isLoading: false,
  isMembersLoading: false,
  isInitialized: false,
  error: null,
};

export const fetchWorkspaces = createAsyncThunk('workspace/fetchWorkspaces', async () => {
  return await workspaceService.getWorkspaces();
});

export const createWorkspace = createAsyncThunk(
  'workspace/createWorkspace',
  async (input: CreateWorkspaceInput) => {
    return await workspaceService.createWorkspace(input);
  },
);

export const updateWorkspace = createAsyncThunk(
  'workspace/updateWorkspace',
  async ({ workspaceId, input }: { workspaceId: string; input: UpdateWorkspaceInput }) => {
    return await workspaceService.updateWorkspace(workspaceId, input);
  },
);

export const archiveWorkspace = createAsyncThunk(
  'workspace/archiveWorkspace',
  async (workspaceId: string) => {
    return await workspaceService.archiveWorkspace(workspaceId);
  },
);

export const restoreWorkspace = createAsyncThunk(
  'workspace/restoreWorkspace',
  async (workspaceId: string) => {
    return await workspaceService.restoreWorkspace(workspaceId);
  },
);

export const deleteWorkspace = createAsyncThunk(
  'workspace/deleteWorkspace',
  async ({ workspaceId, input }: { workspaceId: string; input: DeleteWorkspaceInput }) => {
    return await workspaceService.deleteWorkspace(workspaceId, input);
  },
);

const fetchFormerAssignees = createAsyncThunk(
  'workspace/fetchFormerAssignees',
  async (workspaceId: string) => {
    return await workspaceService.getFormerAssignees(workspaceId);
  },
);

export const fetchMembers = createAsyncThunk(
  'workspace/fetchMembers',
  async (workspaceId: string, { dispatch }) => {
    // Names only; when this fails the member list still loads.
    void dispatch(fetchFormerAssignees(workspaceId));
    return await workspaceService.getMembers(workspaceId);
  },
);

export const addMember = createAsyncThunk(
  'workspace/addMember',
  async ({ workspaceId, input }: { workspaceId: string; input: AddWorkspaceMemberInput }) => {
    return await workspaceService.addMember(workspaceId, input);
  },
);

export const updateMemberRole = createAsyncThunk(
  'workspace/updateMemberRole',
  async ({
    workspaceId,
    memberUserId,
    input,
  }: {
    workspaceId: string;
    memberUserId: string;
    input: UpdateMemberRoleInput;
  }) => {
    return await workspaceService.updateMemberRole(workspaceId, memberUserId, input);
  },
);

export const removeMember = createAsyncThunk(
  'workspace/removeMember',
  async ({ workspaceId, memberUserId }: { workspaceId: string; memberUserId: string }) => {
    await workspaceService.removeMember(workspaceId, memberUserId);
    return memberUserId;
  },
);

const workspaceSlice = createSlice({
  name: 'workspace',
  initialState,
  reducers: {
    setActiveWorkspaceId: (state, action: PayloadAction<string | null>) => {
      state.activeWorkspaceId = action.payload;
      setStoredActiveWorkspaceId(action.payload);
    },
    clearWorkspaceError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isInitialized = true;
        state.workspaces = action.payload;

        // Ensure activeWorkspaceId is valid and exists in user's memberships
        const isValidActive = action.payload.some((w) => w.id === state.activeWorkspaceId);
        if (!isValidActive) {
          if (action.payload.length > 0) {
            state.activeWorkspaceId = action.payload[0].id;
            setStoredActiveWorkspaceId(action.payload[0].id);
          } else {
            state.activeWorkspaceId = null;
            setStoredActiveWorkspaceId(null);
          }
        }
      })
      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.isLoading = false;
        state.isInitialized = true;
        state.error = action.error.message || 'Failed to fetch workspaces';
      })
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.workspaces.unshift(action.payload);
        state.activeWorkspaceId = action.payload.id;
        setStoredActiveWorkspaceId(action.payload.id);
      })
      .addCase(updateWorkspace.fulfilled, (state, action) => {
        const index = state.workspaces.findIndex((w) => w.id === action.payload.id);
        if (index !== -1) {
          state.workspaces[index] = { ...state.workspaces[index], ...action.payload };
        }
      })
      .addCase(archiveWorkspace.fulfilled, (state, action) => {
        const index = state.workspaces.findIndex((w) => w.id === action.payload.id);
        if (index !== -1)
          state.workspaces[index] = { ...state.workspaces[index], ...action.payload };
      })
      .addCase(restoreWorkspace.fulfilled, (state, action) => {
        const index = state.workspaces.findIndex((w) => w.id === action.payload.id);
        if (index !== -1)
          state.workspaces[index] = { ...state.workspaces[index], ...action.payload };
      })
      .addCase(deleteWorkspace.fulfilled, (state, action) => {
        const deletedId = action.payload.workspaceId;
        state.workspaces = state.workspaces.filter((workspace) => workspace.id !== deletedId);
        if (state.activeWorkspaceId === deletedId) {
          state.activeWorkspaceId = state.workspaces[0]?.id || null;
          setStoredActiveWorkspaceId(state.activeWorkspaceId);
        }
        state.members = [];
      })
      .addCase(fetchMembers.pending, (state) => {
        state.isMembersLoading = true;
      })
      .addCase(fetchMembers.fulfilled, (state, action) => {
        state.isMembersLoading = false;
        state.members = action.payload;
      })
      .addCase(fetchFormerAssignees.fulfilled, (state, action) => {
        if (action.meta.arg === state.activeWorkspaceId) state.formerAssignees = action.payload;
      })
      .addCase(fetchMembers.rejected, (state) => {
        state.isMembersLoading = false;
      })
      .addCase(addMember.fulfilled, (state, action) => {
        if (action.payload.workspaceId !== state.activeWorkspaceId) return;
        const existingIndex = state.members.findIndex(
          (member) => member.userId === action.payload.userId,
        );
        if (existingIndex === -1) state.members.push(action.payload);
        else state.members[existingIndex] = { ...state.members[existingIndex], ...action.payload };
      })
      .addCase(updateMemberRole.fulfilled, (state, action) => {
        const index = state.members.findIndex((m) => m.userId === action.payload.userId);
        if (index !== -1) {
          state.members[index] = { ...state.members[index], ...action.payload };
        }
      })
      .addCase(removeMember.fulfilled, (state, action) => {
        state.members = state.members.filter((m) => m.userId !== action.payload);
      });
  },
});

export const { setActiveWorkspaceId, clearWorkspaceError } = workspaceSlice.actions;

/**
 * E2E-SDLC-FLOW P1: the signed-in user's role in the active Workspace. Workspace actions (Test
 * Case, run, Bug, sign-off, subtask work) are authorised by this role on the API, so the web app
 * uses it too. The global account role only decides who may create a Workspace.
 */
export const selectActiveWorkspaceRole = (state: RootState): string => {
  const { workspaces, activeWorkspaceId } = state.workspace;
  const active = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
  return (active?.role || active?.myRole || '').toLowerCase();
};
export default workspaceSlice.reducer;
