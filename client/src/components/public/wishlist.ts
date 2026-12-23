import { createContext, useContext } from "react";

interface WishCtx { has: (id: string) => boolean; toggle: (id: string) => Promise<void> }

export const WishContext = createContext<WishCtx>({ has: () => false, toggle: async () => {} });
export const useWishlist = () => useContext(WishContext);
