import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { formatDue, fromDateOnly, isDateOnly, toDateOnly } from '@/src/lib/dates';
import { COLORS } from '@/src/lib/theme';

type DueDateFieldProps = {
  /** `YYYY-MM-DD` oder `null` */
  value: string | null;
  onChange: (value: string | null) => void;
};

/** Fälligkeitsdatum setzen oder entfernen. Gespeichert wird immer `YYYY-MM-DD` aus lokalen Datumsteilen. */
export function DueDateField({ value, onChange }: DueDateFieldProps) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-foreground">Fällig am</Text>
      <View className="min-h-12 flex-row items-center gap-3">
        <View className="flex-1">
          {Platform.OS === 'ios' ? <IOSPicker value={value} onChange={onChange} /> : null}
          {Platform.OS === 'android' ? <AndroidPicker value={value} onChange={onChange} /> : null}
          {/* Neu aufbauen, wenn „Entfernen“ das Datum leert, damit der Text mitzieht. */}
          {Platform.OS === 'web' ? <WebInput key={value === null ? 'empty' : 'set'} value={value} onChange={onChange} /> : null}
        </View>
        {value ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Fälligkeitsdatum entfernen" onPress={() => onChange(null)} hitSlop={8} className="px-2 py-2">
            <Text className="text-base text-destructive">Entfernen</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function IOSPicker({ value, onChange }: DueDateFieldProps) {
  if (!value) {
    return <PickerButton label="Kein Datum" hint="Datum wählen" onPress={() => onChange(toDateOnly(today()))} muted />;
  }
  return (
    <View className="flex-row">
      <DateTimePicker
        value={fromDateOnly(value)}
        mode="date"
        display="compact"
        locale="de-DE"
        themeVariant="dark"
        onValueChange={(_event, date) => onChange(toDateOnly(date))}
      />
    </View>
  );
}

function AndroidPicker({ value, onChange }: DueDateFieldProps) {
  function open() {
    DateTimePickerAndroid.open({
      value: value ? fromDateOnly(value) : today(),
      mode: 'date',
      onValueChange: (_event, date) => onChange(toDateOnly(date)),
    });
  }
  return <PickerButton label={value ? formatDue(value) : 'Kein Datum'} hint="Datum wählen" onPress={open} muted={!value} />;
}

/** Web hat keinen nativen Picker in dieser Library: Eingabe als TT.MM.JJJJ wäre fehleranfällig, daher JJJJ-MM-TT. */
function WebInput({ value, onChange }: DueDateFieldProps) {
  const [text, setText] = useState(value ?? '');
  const invalid = text !== '' && !isDateOnly(text);
  return (
    <View className="gap-1">
      <TextInput
        value={text}
        onChangeText={(next) => {
          setText(next);
          if (next === '') onChange(null);
          else if (isDateOnly(next)) onChange(next);
        }}
        placeholder="JJJJ-MM-TT"
        placeholderTextColor={COLORS.mutedForeground}
        accessibilityLabel="Fälligkeitsdatum im Format JJJJ-MM-TT"
        className={`min-h-12 rounded-lg border bg-background px-3 text-base text-foreground ${invalid ? 'border-destructive' : 'border-input'}`}
      />
      {invalid ? <Text className="text-xs text-destructive">Bitte ein gültiges Datum im Format JJJJ-MM-TT eingeben.</Text> : null}
    </View>
  );
}

function PickerButton({ label, hint, onPress, muted }: { label: string; hint: string; onPress: () => void; muted?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      className="min-h-12 justify-center rounded-lg border border-input bg-background px-3 active:bg-muted"
    >
      <Text className={`text-base ${muted ? 'text-muted-foreground' : 'text-foreground'}`}>{label}</Text>
    </Pressable>
  );
}
