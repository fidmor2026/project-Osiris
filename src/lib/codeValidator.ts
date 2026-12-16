/**
 * Code Validator - Automatic security and safety checks for generated HTML/JavaScript code
 */

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  code: string;
  message: string;
  severity: "critical" | "high";
  line?: number;
  suggestion?: string;
}

export interface ValidationWarning {
  code: string;
  message: string;
  line?: number;
}

/**
 * Validates HTML/JavaScript code for security issues
 */
export function validateCode(code: string): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  if (!code || typeof code !== "string") {
    return { isValid: true, errors, warnings };
  }

  // Check for critical dangerous patterns
  const criticalPatterns = [
    { pattern: /\.innerHTML\s*=|\.innerHTML\s*\+=/, code: "UNSAFE_INNERHTML", message: "innerHTML can expose XSS vulnerabilities" },
    { pattern: /\beval\s*\(/, code: "EVAL_USAGE", message: "eval() is dangerous and should never be used" },
    { pattern: /new\s+Function\s*\(/, code: "FUNCTION_CONSTRUCTOR", message: "Function constructor is dangerous" },
  ];

  for (const { pattern, code: errorCode, message } of criticalPatterns) {
    if (pattern.test(code)) {
      errors.push({
        code: errorCode,
        message,
        severity: "critical",
        suggestion: "Use safer alternatives like textContent, createElement, or JSON.parse"
      });
    }
  }

  // Check for warnings
  const warningPatterns = [
    { pattern: /document\.write/, code: "DOCUMENT_WRITE", message: "document.write() should be avoided" },
    { pattern: /localStorage|sessionStorage/, code: "STORAGE_API", message: "Storage API access detected - ensure no sensitive data is stored" },
  ];

  for (const { pattern, code: warningCode, message } of warningPatterns) {
    if (pattern.test(code)) {
      warnings.push({
        code: warningCode,
        message,
      });
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Formats validation results for user display
 */
export function formatValidationResults(result: ValidationResult): string {
  if (result.isValid && result.warnings.length === 0) {
    return "✅ Code validation passed";
  }

  let output = "";
  if (result.errors.length > 0) {
    output += "🚨 SECURITY ERRORS:\n";
    for (const error of result.errors) {
      output += `\n  ❌ ${error.message}`;
      if (error.suggestion) output += `\n     → ${error.suggestion}`;
    }
  }

  if (result.warnings.length > 0) {
    output += "\n\n⚠️ WARNINGS:\n";
    for (const warning of result.warnings) {
      output += `\n  ⚠️ ${warning.message}`;
    }
  }

  return output;
}

/**
 * Checks if code has critical security issues
 */
export function hasCriticalIssues(result: ValidationResult): boolean {
  return result.errors.some(error => error.severity === "critical");
}
