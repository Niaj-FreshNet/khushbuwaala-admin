import { Switch } from "@/components/ui/switch";
import { useFormContext } from "react-hook-form";

/** Off: customers always see the product as available. On: at stock 0 the shop offers it as a pre-order. */
export const ShowStockSwitch = () => {
    const form = useFormContext();

    return (
        <div className="flex items-center justify-between w-full sm:w-auto rounded-xl border border-gray-200 px-4 py-3 shadow-2xs bg-white gap-6">
            <div>
                <label htmlFor="showStockPublicly" className="text-xs sm:text-sm font-bold text-gray-900 block">Show stock to customers</label>
                <span className="text-[11px] text-gray-500">Off: always shown as available. On: at stock 0 it becomes a pre-order.</span>
            </div>
            <Switch
                id="showStockPublicly"
                checked={Boolean(form.watch('showStockPublicly'))}
                onCheckedChange={(checked) => form.setValue('showStockPublicly', checked)}
                className="data-[state=checked]:bg-[#4CD964]"
            />
        </div>
    );
};
