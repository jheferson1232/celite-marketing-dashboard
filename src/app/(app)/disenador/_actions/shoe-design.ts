"use server"

import { createServerAction } from "@/lib/create-server-action"
import {
  deleteShoeDesign,
  generateShoeDesign,
  listShoeDesigns,
} from "@/lib/services/shoe-design"

export const listShoeDesignsAction = createServerAction(listShoeDesigns)

export const generateShoeDesignAction = createServerAction(generateShoeDesign)

export const deleteShoeDesignAction = createServerAction(deleteShoeDesign)
