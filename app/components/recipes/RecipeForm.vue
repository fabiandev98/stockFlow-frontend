<script setup lang="ts">
import { z } from "zod";
import {
  reactive,
  ref,
  useI18n,
  useMaterialModule,
  useRecipeModule,
  useRemoteOptions,
  useToast,
  useUnsavedChanges,
} from "#imports";
import { PERMISSION } from "~/constants/permissions";
import type { Product } from "~/types/product";
import type { Recipe, RecipePayload } from "~/types/recipe";
import { apiErrorMessage } from "~/utils/api-errors";
import { focusFirstError, requiredId } from "~/utils/form-errors";

interface IngredientForm { key: number; material_id: number | null; net_quantity: number; }

const props = defineProps<{ product: Product; recipe?: Recipe | null }>();
const emit = defineEmits<{ success: [recipe: Recipe] }>();
const { t } = useI18n();
const toast = useToast();
const { fetchMaterials } = useMaterialModule();
const { saveRecipe } = useRecipeModule();
const saving = ref(false);
const nextKey = ref(1);
const materials = await useRemoteOptions("recipe-materials", (filters) => fetchMaterials({ filters }), [
  ...(props.recipe?.ingredients ?? []).map((ingredient) => ingredient.material),
  ...(props.product.compositions ?? []).map((composition) => composition.material),
]);
const recipeUnitItems = ["g", "kg", "ml", "l", "oz", "lb", "u", "box", "pack"].map((value) => ({
  value,
  label: t(`materials.units.${value}`),
}));

const schema = z.object({
  yield_quantity: z
    .number({ error: t("recipes.form.validation.yield_quantity") })
    .int(t("recipes.form.validation.yield_quantity"))
    .min(1, t("recipes.form.validation.yield_quantity")),
  yield_unit: z.string().min(1),
  target_food_cost_percentage: z
    .number({ error: t("recipes.form.validation.target") })
    .min(1, t("recipes.form.validation.target"))
    .max(100, t("recipes.form.validation.target"))
    .nullable(),
  instructions: z.string(),
  ingredients: z
    .array(
      z.object({
        material_id: requiredId(t("recipes.form.validation.material")),
        net_quantity: z
          .number({ error: t("recipes.form.validation.quantity") })
          .gt(0, t("recipes.form.validation.quantity")),
      })
    )
    .min(1, t("recipes.form.validation.ingredients")),
});

function row(source?: Partial<IngredientForm>): IngredientForm {
  return { key: nextKey.value++, material_id: source?.material_id ?? null, net_quantity: source?.net_quantity ?? 1 };
}

const state = reactive<{ yield_quantity: number; yield_unit: string; target_food_cost_percentage: number | null; instructions: string; ingredients: IngredientForm[] }>({
  yield_quantity: Number(props.recipe?.yield_quantity ?? 1),
  yield_unit: props.recipe?.yield_unit ?? "u",
  target_food_cost_percentage: props.recipe?.target_food_cost_percentage === null || props.recipe?.target_food_cost_percentage === undefined ? null : Number(props.recipe.target_food_cost_percentage),
  instructions: props.recipe?.instructions ?? "",
  ingredients: props.recipe?.ingredients.map((ingredient) => row({ material_id: ingredient.material_id, net_quantity: Number(ingredient.net_quantity) }))
    ?? props.product.compositions?.map((composition) => row({ material_id: composition.material_id, net_quantity: Number(composition.quantity_required) }))
    ?? [row()],
});

const { markSaved } = useUnsavedChanges(state);

function addIngredient(): void { state.ingredients.push(row()); }
function removeIngredient(index: number): void { if (state.ingredients.length > 1) state.ingredients.splice(index, 1); }

function updateIngredients(items: IngredientForm[]): void { state.ingredients = items; }

/** An empty field means "no target", not 0. */
function setTargetFoodCost(value: string | number | null | undefined): void {
  state.target_food_cost_percentage = value === "" || value === null || value === undefined ? null : Number(value);
}

async function submit(): Promise<void> {
  if (saving.value) return;
  saving.value = true;
  try {
    const payload: RecipePayload = {
      yield_quantity: state.yield_quantity,
      yield_unit: state.yield_unit,
      target_food_cost_percentage: state.target_food_cost_percentage,
      instructions: state.instructions.trim() || null,
      ingredients: state.ingredients.map(({ material_id, net_quantity }) => ({ material_id, net_quantity })),
    };
    const recipe = await saveRecipe(props.product.id, payload);
    toast.add({ title: t("recipes.saved"), color: "success" });
    markSaved();
    emit("success", recipe);
  } catch (error: unknown) {
    toast.add({ title: t("common.save_failed"), description: apiErrorMessage(error, t), color: "error" });
  } finally { saving.value = false; }
}
</script>

<template>
  <UForm
    :schema="schema"
    :state="state"
    class="relative space-y-6"
    @submit="submit"
    @error="focusFirstError"
  >
    <div class="max-w-4xl space-y-6">
      <SharedFormSection
        :title="$t('recipes.form.sections.yield')"
        :description="$t('recipes.form.sections.yield_help')"
      >
        <div class="grid grid-cols-1 gap-5 md:grid-cols-3">
          <UFormField :label="$t('recipes.recipe_yield')" name="yield_quantity" required>
            <UInput v-model.number="state.yield_quantity" type="number" min="1" step="1" class="w-full" />
          </UFormField>
          <UFormField :label="$t('recipes.yield_unit')" name="yield_unit" required>
            <USelect v-model="state.yield_unit" :items="recipeUnitItems" value-key="value" class="w-full" />
          </UFormField>
          <UFormField :label="$t('recipes.target_food_cost')" name="target_food_cost_percentage">
            <UInput
              :model-value="state.target_food_cost_percentage ?? ''"
              type="number"
              min="1"
              max="100"
              step="1"
              icon="i-lucide-percent"
              class="w-full"
              @update:model-value="setTargetFoodCost"
            />
          </UFormField>
        </div>
      </SharedFormSection>

      <SharedMaterialCompositionList
        :items="state.ingredients"
        :materials="materials"
        :title="$t('recipes.ingredients')"
        :add-label="$t('recipes.add_ingredient')"
        :material-label="$t('recipes.material')"
        :quantity-label="$t('recipes.net_quantity')"
        :unit-label="$t('materials.unit')"
        :action-label="$t('common.delete')"
        quantity-key="net_quantity"
        field-prefix="ingredients"
        @add="addIngredient"
        @remove="removeIngredient"
        @update:items="updateIngredients"
      />

      <SharedFormSection
        :title="$t('recipes.form.sections.instructions')"
        :description="$t('recipes.form.sections.instructions_help')"
      >
        <UFormField :label="$t('recipes.instructions')" name="instructions">
          <UTextarea v-model="state.instructions" :rows="4" class="w-full" />
        </UFormField>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="$t('recipes.activate_new_version')"
      :loading="saving"
      cancel-to="/recipes"
      :cancel-permission="PERMISSION.PRODUCTS_READ"
    />
  </UForm>
</template>
