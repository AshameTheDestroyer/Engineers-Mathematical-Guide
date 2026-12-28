import { useMutation } from "@tanstack/react-query";
import { ProfileChanges, UpdateProfile } from "@/services/Backend";

export const UPDATE_PROFILE_KEY = "update-profile";

export const useUpdateProfileMutation = () =>
    useMutation({
        mutationKey: [UPDATE_PROFILE_KEY],
        mutationFn: (changes: ProfileChanges) => UpdateProfile(changes),
    });
