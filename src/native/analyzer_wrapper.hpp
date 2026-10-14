#ifndef ADL_ANALYZER_WRAPPER_H
#define ADL_ANALYZER_WRAPPER_H

#include <napi.h>
#include <memory>
#include <vector>
#include <string>
#include <map>
#include <set>

#include "lexer.hpp"
#include "node.hpp"
#include "parser.hpp"
#include "alil_converter.hpp"
#include "config.hpp"
#include "exceptions.hpp"

struct DefinitionInfo {
    int line;
    int column;
    std::string kind;
};

struct DiagnosticInfo {
    int line;
    int column;
    int endLine;
    int endColumn;
    std::string message;
    int severity;  // 1=Error, 2=Warning, 3=Info, 4=Hint
};

class AnalyzerWrapper : public Napi::ObjectWrap<AnalyzerWrapper> {
public:
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    static Napi::Object NewInstance(Napi::Env env);
    
    AnalyzerWrapper(const Napi::CallbackInfo& info);
    ~AnalyzerWrapper();

private:
    static Napi::FunctionReference constructor;
    
    // Instance methods
    Napi::Value Analyze(const Napi::CallbackInfo& info);
    Napi::Value AnalyzeFile(const Napi::CallbackInfo& info);
    Napi::Value GetDiagnostics(const Napi::CallbackInfo& info);
    Napi::Value GetDefinedNames(const Napi::CallbackInfo& info);
    Napi::Value FindDefinition(const Napi::CallbackInfo& info);
    Napi::Value Reset(const Napi::CallbackInfo& info);
    Napi::Value SetConfigPath(const Napi::CallbackInfo& info);
    
    // Internal helpers
    bool DoAnalyze(const std::string& filepath);
    void CollectDefinitions(PNode node);
    void AnalyzeReferences(PNode node);
    bool IsBuiltin(const std::string& name);
    void ClearState();
    void EnsureDefaultConfig();
    
    // State
    std::map<std::string, DefinitionInfo> definitions_;
    std::vector<DiagnosticInfo> diagnostics_;
    std::string configPath_;
    bool analyzed_ = false;
};

#endif // ADL_ANALYZER_WRAPPER_H